// CAScope backend.
// Telegram bot webhook -> CA detection -> token facts -> per-device Durable Object -> WebSocket
// push to the G2 app. Buys run on TON testnet from a per-device buy wallet that the user funds
// from Gram Wallet over TON Connect.
import './shim'
import { handleUpdate } from './bot'
import { deviceHub, directory, isDeviceId, publicUrl, type Env } from './env'
import { json, html, text, preflight } from './http'
import { iconResponse, tonConnectManifest, topupPage } from './topup'
import { setupBot, type TgUpdate } from './telegram'

export { DeviceHub } from './device'
export { Directory } from './directory'

async function topup(req: Request, env: Env, path: string): Promise<Response> {
  const url = new URL(req.url)
  const token = url.searchParams.get('t') ?? ''
  const deviceId = await directory(env).deviceOfToken(token)
  if (!deviceId) return text('link expired: send /wallet in the bot again', 404)
  if (path === '/topup') return html(topupPage(publicUrl(env, req), token))
  if (path === '/topup/info') {
    const w = await deviceHub(env, deviceId).wallet(false)
    return w ? json({ address: w.address, balance: w.balance }) : json({ error: 'dry run' }, 503)
  }
  if (path === '/topup/notify' && req.method === 'POST') {
    await deviceHub(env, deviceId).watchBalance()
    return json({ ok: true })
  }
  return text('not found', 404)
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const path = new URL(req.url).pathname
    if (req.method === 'OPTIONS') return preflight()

    switch (path) {
      case '/health':
        return json({ ok: true })
      case '/icon.png':
        return iconResponse()
      case '/tonconnect-manifest.json':
        return json(tonConnectManifest(publicUrl(env, req)))
      case '/ws': {
        const id = new URL(req.url).searchParams.get('device')
        return isDeviceId(id) ? deviceHub(env, id).fetch(req) : text('bad device', 400)
      }
      case '/tg/webhook': {
        if (req.method !== 'POST') break
        const secret = req.headers.get('x-telegram-bot-api-secret-token')
        if (!env.TG_WEBHOOK_SECRET || secret !== env.TG_WEBHOOK_SECRET) return text('forbidden', 403)
        const update = (await req.json()) as TgUpdate
        ctx.waitUntil(handleUpdate(env, update).catch(e => console.error('update failed', e)))
        return json({ ok: true })
      }
      case '/tg/setup': {
        // After a deploy: register the webhook and command menus. Needs the webhook secret.
        if (req.method !== 'POST' || !env.TG_BOT_TOKEN || !env.TG_WEBHOOK_SECRET) break
        if (req.headers.get('authorization') !== `Bearer ${env.TG_WEBHOOK_SECRET}`) return text('forbidden', 403)
        return json(await setupBot(env, publicUrl(env, req)))
      }
      case '/dev/update': {
        // Local development only: run a fake Telegram update and return the bot's replies.
        if (req.method !== 'POST' || env.DEV_MODE !== '1') break
        const outbox: string[] = []
        await handleUpdate({ ...env, outbox }, (await req.json()) as TgUpdate)
        return json({ ok: true, replies: outbox })
      }
      case '/dev/poll-tracks': {
        if (req.method !== 'POST' || env.DEV_MODE !== '1') break
        const id = new URL(req.url).searchParams.get('device')
        if (!isDeviceId(id)) return text('bad device', 400)
        const emitted = await deviceHub(env, id).pollTrackedWallets()
        return json({ ok: true, emitted })
      }
    }
    if (path.startsWith('/topup')) return topup(req, env, path)
    return text('not found', 404)
  },
} satisfies ExportedHandler<Env>
