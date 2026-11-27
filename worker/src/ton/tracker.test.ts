import { describe, it, expect } from 'vitest'
import { latestEventLt, parseSwaps } from './tracker'

const NOT = 'EQAvlWFDxGF2lXm67y4yzC17wYKD9A0guwPkMs1gOsM__NOT'
const DOGS = 'EQCvxJy4eG8hyHBFsZ7eePxrRsUQSFE_jpptRAYBmcG_DOGS'
const USDT = 'EQCxE6mUtQJKFnGfaROTKOt1lZbDiiX1kCixRv7Nw2Id_sDs'

const swapEvent = (lt: string, swap: Record<string, unknown>, over: Record<string, unknown> = {}) => ({
  lt,
  timestamp: 1_760_000_000,
  in_progress: false,
  actions: [{ type: 'JettonSwap', status: 'ok', JettonSwap: swap }],
  ...over,
})

describe('wallet tracker swap parser', () => {
  it('detects TON buys and sells above the 5 TON noise floor', () => {
    const events = [
      swapEvent('200', { ton_out: 12e9, jetton_master_in: { address: DOGS, symbol: 'DOGS' } }),
      swapEvent('100', { ton_in: 18e9, jetton_master_out: { address: NOT, symbol: 'NOT' } }),
      swapEvent('150', { ton_in: 1.5e9, jetton_master_out: { address: NOT, symbol: 'NOT' } }), // dust: skipped
    ]
    const swaps = parseSwaps(events)
    expect(swaps.map(s => [s.lt, s.side, s.token, s.quoteLabel])).toEqual([
      ['100', 'buy', NOT, '18 TON'],
      ['200', 'sell', DOGS, '12 TON'],
    ])
  })

  it('detects USDT buys and sells above $20 and ignores TON<->USDT conversions', () => {
    const events = [
      swapEvent('300', {
        amount_in: String(50 * 1e6),
        jetton_master_in: { address: USDT, symbol: 'USDT', decimals: 6 },
        jetton_master_out: { address: NOT, symbol: 'NOT', decimals: 9 },
      }),
      swapEvent('310', {
        amount_out: String(120 * 1e6),
        jetton_master_in: { address: DOGS, symbol: 'DOGS', decimals: 9 },
        jetton_master_out: { address: USDT, symbol: 'USDT', decimals: 6 },
      }),
      swapEvent('320', {
        amount_in: String(5 * 1e6), // below $20 floor
        jetton_master_in: { address: USDT, symbol: 'USDT', decimals: 6 },
        jetton_master_out: { address: NOT, symbol: 'NOT', decimals: 9 },
      }),
      swapEvent('330', { ton_in: 100e9, jetton_master_out: { address: USDT, symbol: 'USDT' } }), // TON -> USDT skipped
    ]
    const swaps = parseSwaps(events)
    expect(swaps.map(s => [s.lt, s.side, s.symbol, s.quoteLabel])).toEqual([
      ['300', 'buy', 'NOT', '$50'],
      ['310', 'sell', 'DOGS', '$120'],
    ])
  })

  it('skips transfers, in-progress events, failed actions, and events at or before afterLt', () => {
    const events = [
      { lt: '500', timestamp: 1_760_000_010, in_progress: false, actions: [{ type: 'JettonTransfer', status: 'ok' }] },
      swapEvent('501', { ton_in: 20e9, jetton_master_out: { address: NOT, symbol: 'NOT' } }, { in_progress: true }),
      swapEvent('502', { ton_in: 20e9, jetton_master_out: { address: NOT, symbol: 'NOT' } }, {
        actions: [{ type: 'JettonSwap', status: 'failed', JettonSwap: { ton_in: 20e9, jetton_master_out: { address: NOT } } }],
      }),
      swapEvent('499', { ton_in: 20e9, jetton_master_out: { address: NOT, symbol: 'NOT' } }),
      swapEvent('505', { ton_in: 25e9, jetton_master_out: { address: DOGS, symbol: 'DOGS' } }),
    ]
    expect(latestEventLt(events)).toBe('505')
    expect(parseSwaps(events, { afterLt: '500' }).map(s => s.lt)).toEqual(['505'])
  })
})
