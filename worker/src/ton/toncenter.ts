// toncenter testnet HTTP API over plain fetch (@ton/ton's TonClient pulls in axios, which does
// not run in Workers). Keyless access is about 1 request/s, so 429s are retried with backoff.
import { Address } from '@ton/core'

const BASE = 'https://testnet.toncenter.com/api/v2'
export interface ToncenterEnv { TONCENTER_KEY?: string }

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

async function call<T = any>(env: ToncenterEnv, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  if (env.TONCENTER_KEY) headers['x-api-key'] = env.TONCENTER_KEY
  const init: RequestInit = body === undefined ? { headers } : { method: 'POST', headers, body: JSON.stringify(body) }
  let res = await fetch(`${BASE}/${path}`, init)
  for (let attempt = 1; res.status === 429 && attempt <= 4; attempt++) {
    await sleep(1100 * attempt)
    res = await fetch(`${BASE}/${path}`, init)
  }
  const data: any = await res.json().catch(() => ({}))
  if (!data.ok) throw new Error(`toncenter ${path.split('?')[0]}: ${data.error ?? res.status}`)
  return data.result
}

export const nanoToGram = (nano: bigint) => Number(nano) / 1e9

export async function balance(env: ToncenterEnv, address: string): Promise<bigint> {
  return BigInt(await call<string>(env, `getAddressBalance?address=${address}`))
}

/** Undeployed wallets report no seqno; they deploy with seqno 0 on their first send. */
export async function seqno(env: ToncenterEnv, address: string): Promise<number> {
  const info = await call<any>(env, `getWalletInformation?address=${address}`)
  return typeof info?.seqno === 'number' ? info.seqno : 0
}

export async function sendBoc(env: ToncenterEnv, bocBase64: string): Promise<void> {
  await call(env, 'sendBoc', { boc: bocBase64 })
}

/** Who funded the wallet, read from the chain: the sender with the most value across the last 20
 *  transfers in. The wallet itself is skipped (testnet buy orders are transfers to itself), and
 *  summing by value means a stranger's dust can't redirect /withdraw. */
export async function lastFunder(env: ToncenterEnv, address: string): Promise<string | null> {
  const txs = await call<any[]>(env, `getTransactions?address=${address}&limit=20`)
  const self = Address.parse(address)
  const sums = new Map<string, bigint>()
  for (const tx of txs) {
    const from = tx?.in_msg?.source
    const value = BigInt(tx?.in_msg?.value ?? '0')
    if (!from || value <= 0n) continue
    const a = Address.parse(from)
    if (a.equals(self)) continue
    const key = a.toString({ testOnly: true, bounceable: false })
    sums.set(key, (sums.get(key) ?? 0n) + value)
  }
  let best: string | null = null
  let top = 0n
  for (const [key, value] of sums) if (value > top) { best = key; top = value }
  return best
}
