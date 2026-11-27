// Rug flags: fixed, explainable thresholds. A flag never blocks a buy outright; it turns the
// double-tap into a hold, so buying a flagged token takes a deliberate gesture.
import type { TokenFacts } from './token'

export type FlagCode =
  | 'NO_DATA' | 'MINTABLE' | 'TOP10_HIGH' | 'DEV_HIGH'
  | 'LOW_LIQ' | 'TOO_NEW' | 'FEW_HOLDERS' | 'CLONE_TICKER'
  | 'WALLET_SOLD'
export interface Flag { code: FlagCode; label: string }

export const LIMITS = {
  top10MaxPct: 50,
  devMaxPct: 10,
  minLiquidityUsd: 5_000,
  minPoolAgeMs: 10 * 60_000,
  minHolders: 50,
} as const

// Tickers that scammers copy. Same ticker at a different address = clone.
export const REAL_ADDRESSES: Record<string, string[]> = {
  USDT: ['EQCxE6mUtQJKFnGfaROTKOt1lZbDiiX1kCixRv7Nw2Id_sDs'],
  NOT: ['EQAvlWFDxGF2lXm67y4yzC17wYKD9A0guwPkMs1gOsM__NOT'],
  DOGS: ['EQCvxJy4eG8hyHBFsZ7eePxrRsUQSFE_jpptRAYBmcG_DOGS'],
}

type Rule = (f: TokenFacts, now: number) => Flag | null
const has = <T>(v: T | null): v is T => v !== null

const RULES: Rule[] = [
  f => [f.priceUsd, f.liquidityUsd, f.holders, f.top10Pct].some(has) ? null : { code: 'NO_DATA', label: 'no market data' },
  f => f.mintable === true ? { code: 'MINTABLE', label: 'mint ON' } : null,
  f => has(f.top10Pct) && f.top10Pct > LIMITS.top10MaxPct ? { code: 'TOP10_HIGH', label: `top10 ${Math.round(f.top10Pct)}%` } : null,
  f => has(f.devPct) && f.devPct > LIMITS.devMaxPct ? { code: 'DEV_HIGH', label: `dev ${Math.round(f.devPct)}%` } : null,
  f => has(f.liquidityUsd) && f.liquidityUsd < LIMITS.minLiquidityUsd ? { code: 'LOW_LIQ', label: 'low liq' } : null,
  (f, now) => has(f.pairCreatedAt) && now - f.pairCreatedAt < LIMITS.minPoolAgeMs ? { code: 'TOO_NEW', label: '<10m old' } : null,
  f => has(f.holders) && f.holders < LIMITS.minHolders ? { code: 'FEW_HOLDERS', label: `${f.holders} holders` } : null,
  f => {
    const real = REAL_ADDRESSES[f.symbol.replace(/^\$/, '').toUpperCase()]
    return real && !real.includes(f.address) ? { code: 'CLONE_TICKER', label: 'ticker clone' } : null
  },
]

export function rugFlags(f: TokenFacts, now = Date.now()): Flag[] {
  return RULES.map(rule => rule(f, now)).filter(has)
}
