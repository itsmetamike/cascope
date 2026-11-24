import { describe, it, expect } from 'vitest'
import {
  findCAs, canonicalTon, rugFlags, checkBuy, utcDay, blankFacts,
  fmtUsd, fmtCount, fmtAge, flagLine, fmtGram,
  type TokenFacts, type Card,
} from './index'

const NOT = 'EQAvlWFDxGF2lXm67y4yzC17wYKD9A0guwPkMs1gOsM__NOT'
const PEPE = '0x6982508145454Ce325dDbE47a25d4ec3d2311933'
const SOL_MINT = '7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr'

describe('findCAs', () => {
  it('pulls a TON CA out of a call post', () => {
    const r = findCAs(`🚀 new gem $FROG\nCA: ${NOT}\nLFG`)
    expect(r).toEqual([{ chain: 'ton', address: NOT, raw: NOT }])
  })
  it('maps any TON form to one canonical address', () => {
    expect(canonicalTon(NOT)).toBe(NOT)
  })
  it('drops a TON lookalike with a broken checksum', () => {
    const broken = NOT.slice(0, -1) + 'A'
    expect(findCAs(broken).filter(c => c.chain === 'ton')).toEqual([])
  })
  it('finds EVM and Solana, ignores long plain words', () => {
    const r = findCAs(`eth ${PEPE} sol ${SOL_MINT} and averyveryverylongwordwithoutdigitsatallok`)
    expect(r.map(c => c.chain).sort()).toEqual(['evm', 'sol'])
    expect(r.find(c => c.chain === 'evm')!.address).toBe(PEPE.toLowerCase())
  })
  it('never reads a TON address as Solana', () => {
    expect(findCAs(NOT).map(c => c.chain)).toEqual(['ton'])
  })
  it('dedupes and respects the limit', () => {
    expect(findCAs(`${NOT} ${NOT}`)).toHaveLength(1)
    expect(findCAs(`${NOT} ${PEPE} ${SOL_MINT}`, 2)).toHaveLength(2)
  })
})

const clean: TokenFacts = {
  ...blankFacts('ton', 'X'),
  symbol: 'FROG', name: 'Frog', priceUsd: 0.01, mcapUsd: 1e5, liquidityUsd: 1.5e5,
  holders: 1000, top10Pct: 18, devPct: 0.9, mintable: false, pairCreatedAt: Date.now() - 2 * 3600e3,
}

describe('rugFlags', () => {
  it('clean token: no flags', () => expect(rugFlags(clean)).toEqual([]))
  it('raises every threshold flag', () => {
    const f = rugFlags({ ...clean, mintable: true, top10Pct: 80, devPct: 30, liquidityUsd: 1000, pairCreatedAt: Date.now() - 60e3, holders: 12 })
    expect(f.map(x => x.code).sort()).toEqual(['DEV_HIGH', 'FEW_HOLDERS', 'LOW_LIQ', 'MINTABLE', 'TOO_NEW', 'TOP10_HIGH'])
  })
  it('spots a ticker clone but not the real token', () => {
    expect(rugFlags({ ...clean, symbol: '$NOT', address: 'EQfake' }).map(x => x.code)).toContain('CLONE_TICKER')
    expect(rugFlags({ ...clean, symbol: 'NOT', address: NOT }).map(x => x.code)).not.toContain('CLONE_TICKER')
  })
  it('flags missing market data', () => {
    expect(rugFlags(blankFacts('ton', 'X')).map(x => x.code)).toContain('NO_DATA')
  })
})

describe('checkBuy', () => {
  const card = (over: Partial<Card> = {}): Card => ({ id: 'ton:X', facts: clean, flags: [], sightings: [], firstSeenAt: 0, ...over })
  const now = Date.parse('2026-11-25T12:00:00Z')
  it('passes a clean preset buy and adds to today', () => {
    expect(checkBuy(card(), { sizeUsd: 100, confirmFlags: false }, { day: '2026-11-25', usd: 50 }, 500, now))
      .toEqual({ ok: true, spend: { day: '2026-11-25', usd: 150 } })
  })
  it('refuses unknown card, odd size, read-only chain', () => {
    expect(checkBuy(undefined, { sizeUsd: 25, confirmFlags: false }, undefined, 500, now)).toMatchObject({ ok: false, text: 'card expired' })
    expect(checkBuy(card(), { sizeUsd: 999, confirmFlags: true }, undefined, 500, now)).toMatchObject({ ok: false, text: 'bad size' })
    expect(checkBuy(card({ facts: { ...clean, chain: 'evm', tradable: false } }), { sizeUsd: 25, confirmFlags: true }, undefined, 500, now))
      .toMatchObject({ ok: false, text: 'EVM is read-only' })
  })
  it('flagged token needs the hold', () => {
    const flagged = card({ flags: [{ code: 'MINTABLE', label: 'mint ON' }] })
    expect(checkBuy(flagged, { sizeUsd: 25, confirmFlags: false }, undefined, 500, now).ok).toBe(false)
    expect(checkBuy(flagged, { sizeUsd: 25, confirmFlags: true }, undefined, 500, now).ok).toBe(true)
  })
  it('daily cap holds today and resets tomorrow', () => {
    expect(checkBuy(card(), { sizeUsd: 250, confirmFlags: false }, { day: '2026-11-25', usd: 400 }, 500, now)).toMatchObject({ ok: false })
    expect(checkBuy(card(), { sizeUsd: 250, confirmFlags: false }, { day: '2026-11-24', usd: 400 }, 500, now))
      .toEqual({ ok: true, spend: { day: '2026-11-25', usd: 250 } })
    expect(utcDay(now)).toBe('2026-11-25')
  })
})

describe('format', () => {
  it('money and counts', () => {
    expect(fmtUsd(115000)).toBe('115K')
    expect(fmtUsd(1500)).toBe('1.5K')
    expect(fmtUsd(395.27e6)).toBe('395M')
    expect(fmtUsd(0.00001234)).toBe('0.000012')
    expect(fmtUsd(null)).toBe('?')
    expect(fmtCount(6)).toBe('6')
    expect(fmtCount(2855865)).toBe('2.9M')
    expect(fmtGram(1.234)).toBe('1.23')
  })
  it('age and flag line', () => {
    expect(fmtAge(Date.now() - 800 * 86400e3)).toBe('2y')
    expect(fmtAge(Date.now() - 5 * 60e3)).toBe('5m')
    expect(flagLine([])).toBe('no flags')
    const l = flagLine(['mint ON', 'top10 100%', 'low liq', '6 holders'])
    expect(l).toBe('! 4: mint ON, top10 100% +2')
  })
})
