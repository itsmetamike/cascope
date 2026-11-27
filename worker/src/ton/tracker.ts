// Read-only TON mainnet wallet swap watcher (TonAPI).
// Watches DEX swaps only (buys + sells, TON or USDT legs) above a noise floor;
// transfers, staking, and dust swaps are skipped so the glasses stay quiet.
import { canonicalTon } from '@hu/shared'

const TONAPI = 'https://tonapi.io/v2'
const USDT = 'EQCxE6mUtQJKFnGfaROTKOt1lZbDiiX1kCixRv7Nw2Id_sDs'

export const MIN_SWAP_TON = 5
export const MIN_SWAP_USDT = 20

export interface TrackedSwap {
  lt: string
  timestamp: number
  side: 'buy' | 'sell'
  token: string       // canonical mainnet TON jetton master address
  symbol?: string
  quoteLabel: string  // e.g. "18 TON" or "$120"
}

export interface ParseSwapOpts {
  afterLt?: string
  afterTimestamp?: number
  minTon?: number
  minUsdt?: number
}

const toNum = (v: unknown): number => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN
  return Number.isFinite(n) ? n : 0
}

const isUsdt = (addr: string | null) => addr === USDT

export function latestEventLt(events: any[]): string {
  let max = 0n
  for (const ev of events) {
    if (ev?.in_progress) continue
    try {
      const lt = BigInt(ev?.lt ?? 0)
      if (lt > max) max = lt
    } catch { /* ignore malformed lt */ }
  }
  return max > 0n ? max.toString() : '0'
}

/** Extract finalized DEX buys & sells above the noise floor, sorted oldest first. */
export function parseSwaps(events: any[], opts: ParseSwapOpts = {}): TrackedSwap[] {
  const afterLt = opts.afterLt ? BigInt(opts.afterLt) : 0n
  const afterTs = opts.afterTimestamp ?? 0
  const minTon = opts.minTon ?? MIN_SWAP_TON
  const minUsdt = opts.minUsdt ?? MIN_SWAP_USDT
  const out: TrackedSwap[] = []

  for (const ev of events) {
    if (!ev || ev.in_progress) continue
    let ltBig = 0n
    try { ltBig = BigInt(ev.lt ?? 0) } catch { continue }
    const ts = toNum(ev.timestamp)
    if (afterLt > 0n ? ltBig <= afterLt : afterTs > 0 && ts <= afterTs) continue

    for (const act of ev.actions ?? []) {
      if (act?.type !== 'JettonSwap' || act?.status !== 'ok' || !act.JettonSwap) continue
      const s = act.JettonSwap
      const tonIn = toNum(s.ton_in) / 1e9
      const tonOut = toNum(s.ton_out) / 1e9
      const masterIn = s.jetton_master_in?.address ? canonicalTon(s.jetton_master_in.address) : null
      const masterOut = s.jetton_master_out?.address ? canonicalTon(s.jetton_master_out.address) : null
      const amtIn = toNum(s.amount_in)
      const amtOut = toNum(s.amount_out)
      const decIn = toNum(s.jetton_master_in?.decimals ?? 6) || 6
      const decOut = toNum(s.jetton_master_out?.decimals ?? 6) || 6

      let side: 'buy' | 'sell' | null = null
      let token: string | null = null
      let symbol: string | undefined
      let quoteLabel = ''

      if (tonIn > 0 && masterOut && !isUsdt(masterOut)) {
        if (tonIn < minTon) continue
        side = 'buy'; token = masterOut; symbol = s.jetton_master_out?.symbol
        quoteLabel = `${Math.round(tonIn)} TON`
      } else if (tonOut > 0 && masterIn && !isUsdt(masterIn)) {
        if (tonOut < minTon) continue
        side = 'sell'; token = masterIn; symbol = s.jetton_master_in?.symbol
        quoteLabel = `${Math.round(tonOut)} TON`
      } else if (isUsdt(masterIn) && masterOut && !isUsdt(masterOut)) {
        const usd = amtIn / 10 ** decIn
        if (usd < minUsdt) continue
        side = 'buy'; token = masterOut; symbol = s.jetton_master_out?.symbol
        quoteLabel = `$${Math.round(usd)}`
      } else if (masterIn && !isUsdt(masterIn) && isUsdt(masterOut)) {
        const usd = amtOut / 10 ** decOut
        if (usd < minUsdt) continue
        side = 'sell'; token = masterIn; symbol = s.jetton_master_in?.symbol
        quoteLabel = `$${Math.round(usd)}`
      }

      if (side && token) {
        out.push({ lt: ltBig.toString(), timestamp: ts, side, token, symbol, quoteLabel })
      }
    }
  }

  return out.sort((a, b) => (BigInt(a.lt) < BigInt(b.lt) ? -1 : BigInt(a.lt) > BigInt(b.lt) ? 1 : 0))
}

export async function fetchAccountEvents(address: string, env: { TONAPI_KEY?: string }, limit = 15): Promise<any[] | null> {
  const headers: Record<string, string> = { accept: 'application/json', 'user-agent': 'CAScope/1.0' }
  if (env.TONAPI_KEY) headers.authorization = `Bearer ${env.TONAPI_KEY}`
  try {
    const r = await fetch(`${TONAPI}/accounts/${encodeURIComponent(address)}/events?limit=${limit}`, { headers })
    if (!r.ok) {
      console.warn('tracker', r.status, address.slice(0, 10))
      return null
    }
    const j = (await r.json()) as { events?: any[] }
    return Array.isArray(j.events) ? j.events : []
  } catch (e) {
    console.warn('tracker failed', String(e))
    return null
  }
}
