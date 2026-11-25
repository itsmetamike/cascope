// Token facts from public read-only APIs, no keys needed:
//   GeckoTerminal: price, mcap, liquidity, pools, candles (all chains)
//   TonAPI: holders, supply, admin (TON jettons only)
import { blankFacts, type Candle, type Chain, type TokenFacts } from '@hu/shared'

const GECKO = 'https://api.geckoterminal.com/api/v2'
const GECKO_NETWORK: Record<Chain, string> = { ton: 'ton', sol: 'solana', evm: 'eth' }
const TONAPI = 'https://tonapi.io/v2'

// Keyless GeckoTerminal limits by IP, and Cloudflare Workers share egress IPs, so in production it
// 429s. With COINGECKO_KEY the same data comes from CoinGecko's on-chain API, limited per key.
type Gecko = { base: string; headers: Record<string, string> }
const gecko = (key?: string): Gecko =>
  key ? { base: 'https://api.coingecko.com/api/v3/onchain', headers: { 'x-cg-demo-api-key': key } } : { base: GECKO, headers: {} }

// GeckoTerminal's free tier allows ~30 calls/min, and a card costs 2-3, so 429s get a short retry.
async function getJson(url: string, headers: Record<string, string> = {}): Promise<any> {
  try {
    for (let attempt = 0; ; attempt++) {
      const r = await fetch(url, { headers: { accept: 'application/json', 'user-agent': 'CAScope/1.0', ...headers } })
      if (r.status === 429 && attempt < 3) {
        await new Promise(res => setTimeout(res, 1500 * (attempt + 1)))
        continue
      }
      if (!r.ok) console.warn('market', r.status, url.split('?')[0])
      return r.ok ? await r.json() : null
    }
  } catch (e) {
    console.warn('market failed', url.split('?')[0], String(e))
    return null
  }
}

const toNum = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number.parseFloat(v) : NaN
  return Number.isFinite(n) ? n : null
}

export async function fetchFacts(chain: Chain, address: string, env: { TONAPI_KEY?: string; COINGECKO_KEY?: string }): Promise<TokenFacts> {
  const facts = blankFacts(chain, address)
  const network = GECKO_NETWORK[chain]
  const g = gecko(env.COINGECKO_KEY)
  const auth: Record<string, string> = env.TONAPI_KEY ? { authorization: `Bearer ${env.TONAPI_KEY}` } : {}
  const isTon = chain === 'ton'

  const [token, jetton, holders] = await Promise.all([
    getJson(`${g.base}/networks/${network}/tokens/${address}?include=top_pools`, g.headers),
    isTon ? getJson(`${TONAPI}/jettons/${address}`, auth) : null,
    isTon ? getJson(`${TONAPI}/jettons/${address}/holders?limit=20`, auth) : null,
  ])

  const market = token?.data?.attributes
  if (market) {
    facts.symbol = market.symbol ?? facts.symbol
    facts.name = market.name ?? ''
    facts.priceUsd = toNum(market.price_usd)
    facts.mcapUsd = toNum(market.market_cap_usd) ?? toNum(market.fdv_usd)
    facts.liquidityUsd = toNum(market.total_reserve_in_usd)
  }

  if (jetton) applyJetton(facts, jetton, holders?.addresses ?? [])

  const pools: any[] = (token?.included ?? []).filter((x: any) => x.type === 'pool')
  const deepest = pools.sort((a, b) => (toNum(b.attributes?.reserve_in_usd) ?? 0) - (toNum(a.attributes?.reserve_in_usd) ?? 0))[0]
  if (deepest) {
    const created = deepest.attributes?.pool_created_at
    facts.pairCreatedAt = created ? Date.parse(created) : null
    facts.candles = await candles(g, network, deepest.attributes?.address, address)
  }
  return facts
}

function applyJetton(facts: TokenFacts, jetton: any, top: any[]) {
  facts.symbol = jetton.metadata?.symbol ?? facts.symbol
  facts.name = jetton.metadata?.name ?? facts.name
  facts.holders = typeof jetton.holders_count === 'number' ? jetton.holders_count : null
  // An admin that is still set can mint more supply. A revoked admin (null) cannot.
  const admin: string | undefined = jetton.admin?.address
  facts.mintable = Boolean(admin)
  const supply = toNum(jetton.total_supply)
  if (!supply || top.length === 0) return
  const bal = (h: any) => toNum(h.balance) ?? 0
  // DEX pools, vaults and other contracts hold liquidity, not a stake: only wallets count
  const wallets = top.filter(h => h.owner?.is_wallet !== false).slice(0, 10)
  facts.top10Pct = (wallets.reduce((s, h) => s + bal(h), 0) / supply) * 100
  if (admin) {
    const dev = top.find(h => h.owner?.address === admin)
    facts.devPct = dev ? (bal(dev) / supply) * 100 : 0
  }
}

async function candles(g: Gecko, network: string, pool: string | undefined, token: string): Promise<Candle[]> {
  if (!pool) return []
  const load = async (timeframe: string, aggregate: number): Promise<number[][]> => {
    const url = `${g.base}/networks/${network}/pools/${pool}/ohlcv/${timeframe}?aggregate=${aggregate}&limit=48&currency=usd&token=${token}`
    return (await getJson(url, g.headers))?.data?.attributes?.ohlcv_list ?? []
  }
  let rows = await load('hour', 1)
  if (rows.length < 12) rows = await load('minute', 5) // fresh launches have too little hourly history
  return rows.map(([t, o, h, l, c, v]) => ({ t: t * 1000, o, h, l, c, v })).sort((a, b) => a.t - b.t)
}
