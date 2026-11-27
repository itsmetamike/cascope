// DeviceHub: one Durable Object per pair of glasses. Holds the socket, the card stack, the
// daily spend and the link to its buy wallet.
import { DurableObject } from 'cloudflare:workers'
import { rugFlags, checkBuy, type BuyWallet, type Card, type ClientMsg, type DailySpend, type FoundCA, type ServerMsg } from '@hu/shared'
import { directory, numVar, type Env } from './env'
import { fetchFacts } from './market'
import { buyWallet, buy, withdrawAll, balance, lastFunder, nanoToGram, type BuyWalletKey } from './ton/buywallet'

const MAX_CARDS = 20
const POLL_EVERY_MS = 5000
const POLL_TIMES = 12 // ~1 min of balance watching after a top-up, buy or withdraw
const SEND_GAP_MS = 12_000 // a second transfer before the first lands would reuse its seqno and be dropped

interface Watch { left: number; last: number | null }

export class DeviceHub extends DurableObject<Env> {
  private walletKey?: Promise<BuyWalletKey | null>

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    // The runtime answers pings without waking the object; the app uses this to spot dead sockets.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"type":"ping"}', '{"type":"pong"}'))
  }

  private broadcast(msg: ServerMsg) {
    const raw = JSON.stringify(msg)
    for (const ws of this.ctx.getWebSockets()) {
      try { ws.send(raw) } catch { /* closing socket */ }
    }
  }

  private cards = async () => (await this.ctx.storage.get<Card[]>('cards')) ?? []
  private ape = async () => (await this.ctx.storage.get<boolean>('ape')) ?? false // ape mode is a hidden extra, off until switched on

  // Key derivation runs once per object lifetime. The device id is stored on first connect.
  private key(deviceId?: string): Promise<BuyWalletKey | null> {
    this.walletKey ??= (deviceId ? Promise.resolve(deviceId) : this.ctx.storage.get<string>('deviceId'))
      .then(id => (id ? buyWallet(this.env, id) : null))
    return this.walletKey
  }

  // ---------- glasses socket ----------
  async fetch(req: Request): Promise<Response> {
    if (req.headers.get('upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 })
    const deviceId = new URL(req.url).searchParams.get('device')!
    await this.ctx.storage.put('deviceId', deviceId)
    const [client, server] = Object.values(new WebSocketPair())
    this.ctx.acceptWebSocket(server)

    const k = await this.key(deviceId)
    const wallet: BuyWallet | undefined = k ? { address: k.address, balance: null, funder: null } : undefined
    const tgUser = await this.ctx.storage.get<string>('tgUser')
    const ape = await this.ape()
    const gramPerUsd = numVar(this.env.DEMO_GRAM_PER_USD, 0.001)
    const hello: ServerMsg = tgUser
      ? { type: 'hello', paired: true, tgUser, wallet, ape, gramPerUsd }
      : { type: 'hello', paired: false, pairCode: await directory(this.env).issueCode(deviceId), wallet, ape, gramPerUsd }
    server.send(JSON.stringify(hello))

    if (k) this.pushBalance().catch(() => {}) // balance is a network call: follow up, don't block hello
    const [latest] = await this.cards()       // a reconnecting app (phone woke up) gets its card back
    if (latest) server.send(JSON.stringify({ type: 'card', card: latest } satisfies ServerMsg))
    return new Response(null, { status: 101, webSocket: client })
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    let msg: ClientMsg
    try { msg = JSON.parse(typeof raw === 'string' ? raw : new TextDecoder().decode(raw)) } catch { return }
    if (msg.type === 'dismiss') {
      const id = msg.cardId
      await this.ctx.storage.put('cards', (await this.cards()).filter(c => c.id !== id))
    } else if (msg.type === 'set_ape') {
      await this.setApe(msg.ape === true)
    } else if (msg.type === 'buy') {
      const result = await this.handleBuy(msg)
      ws.send(JSON.stringify({ type: 'buy_result', cardId: msg.cardId, ...result } satisfies ServerMsg))
    }
  }

  async webSocketClose(ws: WebSocket, code: number) {
    try { ws.close(code) } catch { /* already closed */ }
  }

  private async handleBuy(msg: Extract<ClientMsg, { type: 'buy' }>): Promise<{ ok: boolean; text: string; tx?: string }> {
    const card = (await this.cards()).find(c => c.id === msg.cardId)
    const verdict = checkBuy(card, msg, await this.ctx.storage.get<DailySpend>('spend'), numVar(this.env.DAILY_CAP_USD, 500))
    if (!verdict.ok) return { ok: false, text: verdict.text }
    if (!this.claimSend()) return { ok: false, text: 'last order still landing, try again' }
    try {
      const r = await buy(this.env, await this.key(), { symbol: card!.facts.symbol, address: card!.facts.address, sizeUsd: msg.sizeUsd })
      if (r.ok) {
        await this.ctx.storage.put('spend', verdict.spend)
        if (r.tx) await this.watchBalance()
      } else this.sendingUntil = 0
      return r
    } catch (e) {
      this.sendingUntil = 0
      return { ok: false, text: 'buy failed: ' + String((e as Error).message).slice(0, 60) }
    }
  }

  // ---------- called by the bot ----------
  async markPaired(tgUser: string): Promise<void> {
    await this.ctx.storage.put('tgUser', tgUser)
    this.broadcast({ type: 'paired', tgUser })
  }

  /** Ape mode on/off; no argument flips it. Returns the new setting. */
  async setApe(on?: boolean): Promise<boolean> {
    const next = on ?? !(await this.ape())
    await this.ctx.storage.put('ape', next)
    this.broadcast({ type: 'settings', ape: next })
    return next
  }

  async addSighting(ca: FoundCA, chatTitle: string): Promise<{ symbol: string; flags: number }> {
    const id = `${ca.chain}:${ca.address}`
    const now = Date.now()
    const cards = await this.cards()
    const prev = cards.find(c => c.id === id)
    const facts = await fetchFacts(ca.chain, ca.address, this.env) // always refetch: prices move
    const card: Card = {
      id,
      facts,
      flags: rugFlags(facts, now),
      sightings: [...(prev?.sightings ?? []), { chatTitle, at: now }],
      firstSeenAt: prev?.firstSeenAt ?? now,
    }
    await this.ctx.storage.put('cards', [card, ...cards.filter(c => c.id !== id)].slice(0, MAX_CARDS))
    this.broadcast({ type: 'card', card })
    return { symbol: facts.symbol, flags: card.flags.length }
  }

  async wallet(withFunder = true): Promise<BuyWallet | null> {
    const k = await this.key()
    if (!k) return null
    let bal: number | null = null
    let funder: string | null = null
    try { bal = nanoToGram(await balance(this.env, k.address)) } catch { /* rate limited: unknown */ }
    if (withFunder && bal) {
      try { funder = await lastFunder(this.env, k.address) } catch { /* unknown */ }
    }
    return { address: k.address, balance: bal, funder }
  }

  private sendingUntil = 0
  /** Claimed synchronously, before any await, so two buys racing in the same instance can't both pass. */
  private claimSend(): boolean {
    const now = Date.now()
    if (now < this.sendingUntil) return false
    this.sendingUntil = now + SEND_GAP_MS
    return true
  }

  async withdraw(to?: string): Promise<string> {
    if (!this.claimSend()) return 'The last transfer is still landing. Try /withdraw again in a few seconds.'
    const r = await withdrawAll(this.env, await this.key(), to).catch(e => ({ ok: false, text: 'withdraw failed: ' + String((e as Error).message).slice(0, 60) }))
    if (r.ok) await this.watchBalance()
    else this.sendingUntil = 0
    return r.text
  }

  // ---------- balance watch: poll the chain for ~1 min and push changes ----------
  private async pushBalance(): Promise<BuyWallet | null> {
    const w = await this.wallet(false)
    if (w && w.balance != null) this.broadcast({ type: 'wallet', wallet: w }) // rate limited: keep the last good number
    return w
  }

  async watchBalance(): Promise<void> {
    const w = await this.wallet(false)
    await this.ctx.storage.put<Watch>('watch', { left: POLL_TIMES, last: w?.balance ?? null })
    await this.ctx.storage.setAlarm(Date.now() + POLL_EVERY_MS)
  }

  async alarm(): Promise<void> {
    const watch = await this.ctx.storage.get<Watch>('watch')
    if (!watch) return
    const w = await this.pushBalance().catch(() => null)
    if ((w && w.balance != null && w.balance !== watch.last) || --watch.left <= 0) {
      await this.ctx.storage.delete('watch')
      return
    }
    await this.ctx.storage.put('watch', watch)
    await this.ctx.storage.setAlarm(Date.now() + POLL_EVERY_MS)
  }
}
