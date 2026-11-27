// DeviceHub: one Durable Object per pair of glasses. Holds the socket, the card stack, the
// daily spend and the link to its buy wallet.
import { DurableObject } from 'cloudflare:workers'
import {
  canonicalTon, fmtAge, rugFlags, checkBuy, shortAddr,
  type BuyWallet, type Card, type ClientMsg, type DailySpend, type Flag, type FoundCA, type ServerMsg,
} from '@hu/shared'
import { directory, numVar, type Env } from './env'
import { fetchFacts } from './market'
import { buyWallet, buy, withdrawAll, balance, lastFunder, nanoToGram, type BuyWalletKey } from './ton/buywallet'
import { fetchAccountEvents, latestEventLt, MIN_SWAP_TON, parseSwaps } from './ton/tracker'

const MAX_CARDS = 20
const MAX_TRACKED = 3
const MAX_SWAPS_PER_POLL = 3
const POLL_EVERY_MS = 5000
const POLL_TIMES = 12 // ~1 min of balance watching after a top-up, buy or withdraw
const TRACK_EVERY_MS = 60_000 // poll tracked mainnet wallets once a minute
const SEND_GAP_MS = 12_000 // a second transfer before the first lands would reuse its seqno and be dropped

interface Watch { left: number; last: number | null }
export interface TrackedWallet { address: string; label: string; lastLt: string; addedAt: number }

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
  private tracked = async () => (await this.ctx.storage.get<TrackedWallet[]>('tracked')) ?? []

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

  async addSighting(ca: FoundCA, chatTitle: string, extraFlags: Flag[] = []): Promise<{ symbol: string; flags: number }> {
    const id = `${ca.chain}:${ca.address}`
    const now = Date.now()
    const cards = await this.cards()
    const prev = cards.find(c => c.id === id)
    const facts = await fetchFacts(ca.chain, ca.address, this.env) // always refetch: prices move
    const baseFlags = rugFlags(facts, now)
    const seenCodes = new Set(extraFlags.map(f => f.code))
    const flags = [...extraFlags, ...baseFlags.filter(f => !seenCodes.has(f.code))]
    const card: Card = {
      id,
      facts,
      flags,
      sightings: [...(prev?.sightings ?? []), { chatTitle, at: now }],
      firstSeenAt: prev?.firstSeenAt ?? now,
    }
    await this.ctx.storage.put('cards', [card, ...cards.filter(c => c.id !== id)].slice(0, MAX_CARDS))
    this.broadcast({ type: 'card', card })
    return { symbol: facts.symbol, flags: card.flags.length }
  }

  // ---------- mainnet wallet tracking (DEX buys + sells, no transfers) ----------
  async listTracked(): Promise<TrackedWallet[]> {
    return this.tracked()
  }

  async trackWallet(rawAddr: string, rawLabel?: string): Promise<string> {
    const address = canonicalTon(rawAddr)
    if (!address) return 'That is not a valid TON address. Usage: /track <wallet> [label]'
    const cleanLabel = rawLabel?.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 14)
    const label = cleanLabel || shortAddr(address)

    const list = await this.tracked()
    const idx = list.findIndex(w => w.address === address)
    if (idx < 0 && list.length >= MAX_TRACKED) {
      return `Limit is ${MAX_TRACKED} tracked wallets. Remove one first with /untrack <label or address>.`
    }

    const events = await fetchAccountEvents(address, this.env)
    const lastLt = events ? latestEventLt(events) : '0'
    const recent = events ? parseSwaps(events).at(-1) : undefined
    const entry: TrackedWallet = { address, label, lastLt, addedAt: Math.floor(Date.now() / 1000) }
    const next = idx >= 0 ? list.map((w, i) => (i === idx ? { ...w, label } : w)) : [...list, entry]
    await this.ctx.storage.put('tracked', next)
    await this.ctx.storage.put('nextTrackAt', Date.now() + TRACK_EVERY_MS)
    await this.scheduleNextAlarm()

    const verb = idx >= 0 ? 'Updated label for' : 'Tracking'
    const recentLine = recent
      ? `\nLast swap: ${recent.side === 'buy' ? 'bought' : 'sold'} ${recent.symbol ? '$' + recent.symbol : shortAddr(recent.token)} (${recent.quoteLabel}, ${fmtAge(recent.timestamp * 1000)} ago)`
      : ''
    return `${verb} ${label} (${shortAddr(address)}) ✓\nDEX buys & sells (≥${MIN_SWAP_TON} TON) go straight to your glasses. Transfers are skipped.${recentLine}`
  }

  async untrackWallet(query: string): Promise<string> {
    const list = await this.tracked()
    if (list.length === 0) return 'You are not tracking any wallets. Use /track <wallet> [label].'
    const q = query.trim()
    if (q.toLowerCase() === 'all') {
      await this.ctx.storage.delete('tracked')
      await this.ctx.storage.delete('nextTrackAt')
      await this.scheduleNextAlarm()
      return `Stopped tracking all ${list.length} wallet(s).`
    }
    const canon = canonicalTon(q)
    const low = q.toLowerCase()
    const removed = list.find(w => (canon && w.address === canon) || w.label.toLowerCase() === low)
    if (!removed) return `No tracked wallet matched "${q}". Send /tracks to see your list.`
    const rest = list.filter(w => w.address !== removed.address)
    await this.ctx.storage.put('tracked', rest)
    if (rest.length === 0) await this.ctx.storage.delete('nextTrackAt')
    await this.scheduleNextAlarm()
    return `Stopped tracking ${removed.label} (${shortAddr(removed.address)}).`
  }

  async pollTrackedWallets(): Promise<number> {
    const list = await this.tracked()
    if (list.length === 0) return 0
    let emitted = 0
    let changed = false
    for (const w of list) {
      const events = await fetchAccountEvents(w.address, this.env)
      if (!events) continue
      const swaps = parseSwaps(events, { afterLt: w.lastLt !== '0' ? w.lastLt : undefined, afterTimestamp: w.addedAt })
      const newestLt = latestEventLt(events)
      if (newestLt !== '0' && BigInt(newestLt) > BigInt(w.lastLt)) {
        w.lastLt = newestLt
        changed = true
      }
      for (const s of swaps.slice(-MAX_SWAPS_PER_POLL)) {
        const verb = s.side === 'buy' ? 'bought' : 'sold'
        const extra: Flag[] = s.side === 'sell' ? [{ code: 'WALLET_SOLD', label: 'wallet sold' }] : []
        await this.addSighting({ chain: 'ton', address: s.token, raw: s.token }, `${w.label} ${verb}`, extra)
        emitted++
      }
    }
    if (changed) await this.ctx.storage.put('tracked', list)
    return emitted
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

  private async scheduleNextAlarm(): Promise<void> {
    const watch = await this.ctx.storage.get<Watch>('watch')
    const tracked = await this.tracked()
    const nextTimes: number[] = []
    if (watch) nextTimes.push(Date.now() + POLL_EVERY_MS)
    if (tracked.length > 0) {
      const nextTrack = (await this.ctx.storage.get<number>('nextTrackAt')) ?? (Date.now() + TRACK_EVERY_MS)
      nextTimes.push(Math.max(Date.now() + 1000, nextTrack))
    }
    if (nextTimes.length > 0) await this.ctx.storage.setAlarm(Math.min(...nextTimes))
  }

  async watchBalance(): Promise<void> {
    const w = await this.wallet(false)
    await this.ctx.storage.put<Watch>('watch', { left: POLL_TIMES, last: w?.balance ?? null })
    await this.scheduleNextAlarm()
  }

  async alarm(): Promise<void> {
    const watch = await this.ctx.storage.get<Watch>('watch')
    if (watch) {
      const w = await this.pushBalance().catch(() => null)
      if ((w && w.balance != null && w.balance !== watch.last) || --watch.left <= 0) {
        await this.ctx.storage.delete('watch')
      } else {
        await this.ctx.storage.put('watch', watch)
      }
    }

    const tracked = await this.tracked()
    if (tracked.length > 0) {
      const nextTrack = (await this.ctx.storage.get<number>('nextTrackAt')) ?? 0
      if (Date.now() >= nextTrack - 500) {
        await this.pollTrackedWallets().catch(e => console.warn('pollTrackedWallets failed', String(e)))
        await this.ctx.storage.put('nextTrackAt', Date.now() + TRACK_EVERY_MS)
      }
    }

    await this.scheduleNextAlarm()
  }
}
