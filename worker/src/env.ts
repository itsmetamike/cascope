import type { DeviceHub } from './device'
import type { Directory } from './directory'

export interface Env {
  DEVICE: DurableObjectNamespace<DeviceHub>
  DIRECTORY: DurableObjectNamespace<Directory>
  // secrets
  TG_BOT_TOKEN?: string
  TG_WEBHOOK_SECRET?: string
  BUY_WALLET_SECRET?: string // seed for per-device buy wallets
  TON_MNEMONIC?: string      // fallback seed (scripts/new-testnet-wallet.mjs)
  TONAPI_KEY?: string
  COINGECKO_KEY?: string     // CoinGecko Demo key for on-chain market data
  TONCENTER_KEY?: string
  // vars
  PUBLIC_URL?: string
  DAILY_CAP_USD?: string
  DEMO_GRAM_PER_USD?: string
  EXECUTOR?: string          // "stonfi" (default) | "transfer"
  DEV_MODE?: string
  // DEV_MODE only: bot replies captured for /dev/update
  outbox?: string[]
}

export const directory = (env: Env) => env.DIRECTORY.get(env.DIRECTORY.idFromName('directory'))
export const deviceHub = (env: Env, deviceId: string) => env.DEVICE.get(env.DEVICE.idFromName(deviceId))
export const isDeviceId = (s: string | null | undefined): s is string => !!s && /^[A-Za-z0-9_-]{8,64}$/.test(s)

export function publicUrl(env: Env, req?: Request): string {
  const base = env.PUBLIC_URL || (req ? new URL(req.url).origin : 'http://127.0.0.1:8787')
  return base.replace(/\/+$/, '')
}

export const numVar = (v: string | undefined, fallback: number) => {
  const n = v === undefined ? NaN : Number(v)
  return Number.isFinite(n) ? n : fallback
}
