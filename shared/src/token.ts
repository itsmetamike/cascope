// What we know about a token. Every market field is nullable: missing data is shown as "?"
// and counted by the NO_DATA rule rather than guessed.
import type { Chain } from './detect'

export interface Candle { t: number; o: number; h: number; l: number; c: number; v: number }

export interface TokenFacts {
  chain: Chain
  address: string
  symbol: string
  name: string
  priceUsd: number | null
  mcapUsd: number | null
  liquidityUsd: number | null
  holders: number | null
  top10Pct: number | null      // % of supply held by the 10 largest holders
  devPct: number | null        // % held by the jetton admin
  mintable: boolean | null     // admin not revoked = supply can still change
  pairCreatedAt: number | null // unix ms of the deepest pool
  candles: Candle[]
  tradable: boolean            // only TON has a buy path (testnet)
}

export function blankFacts(chain: Chain, address: string): TokenFacts {
  return {
    chain, address, symbol: '?', name: '',
    priceUsd: null, mcapUsd: null, liquidityUsd: null, holders: null,
    top10Pct: null, devPct: null, mintable: null, pairCreatedAt: null,
    candles: [], tradable: chain === 'ton',
  }
}
