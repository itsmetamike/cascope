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

/** Sender of the newest incoming transfer that carried value, read from the chain. */
export async function lastFunder(env: ToncenterEnv, address: string): Promise<string | null> {
  const txs = await call<any[]>(env, `getTransactions?address=${address}&limit=20`)
  for (const tx of txs) {
    const from = tx?.in_msg?.source
    if (from && BigInt(tx?.in_msg?.value ?? '0') > 0n) {
      return Address.parse(from).toString({ testOnly: true, bounceable: false })
    }
  }
  return null
}
