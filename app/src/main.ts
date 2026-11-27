// CAScope for Even G2: pair with the bot, get a card for every CA you forward, buy with a gesture.
// Card gestures: swipe = size (past $250 = next card) · double-tap = buy · hold = buy past flags · tap = full chart
// Hidden: three swipes up past $25 within 2 s switches ape mode (the monster) on or off.
import { OsEventTypeList } from '@evenrealities/even_hub_sdk'
import { BUY_SIZES_USD, type BuySize, type BuyWallet, type Card, type ServerMsg } from '@hu/shared/protocol'
import { bridge, currentPage, setActions, showCard, showFull, showStatus } from './glasses'
import { drawChart } from './chart'
import { drawApe } from './ape'
import { METER_BAND } from '@hu/shared/ape'
import { fmtUsd } from '@hu/shared/format'
import { actionText, pairCodeText, pairedText, statsText } from './text'
import { connect } from './socket'

const BACKEND: string = (import.meta as any).env?.VITE_HU_BACKEND ?? 'http://127.0.0.1:8787'
const HOLD_MS = 700
const RESULT_MS = 6000
const APE_SWIPES = 3
const APE_WINDOW_MS = 2000
const APE_FLASH_MS = 2500
const QUIET_MS = 1500 // double-tap is ignored this long after a card opens or the full chart closes

// ---------- phone-side debug view ----------
const logEl = document.getElementById('log')!
const statusEl = document.getElementById('status')!
const preview = document.getElementById('preview') as HTMLCanvasElement
function log(...parts: unknown[]) {
  const line = parts.map(p => (typeof p === 'string' ? p : JSON.stringify(p))).join(' ')
  console.log(line) // the simulator console is what scripts/e2e-sim.mjs reads
  logEl.textContent = (line + '\n' + logEl.textContent).slice(0, 4000)
}
const mirror = (cv: HTMLCanvasElement) => {
  const g = preview.getContext('2d')!
  g.fillStyle = '#000'
  g.fillRect(0, 0, preview.width, preview.height)
  g.drawImage(cv, 0, 0)
}

// ---------- state ----------
const state = {
  card: null as Card | null,
  queue: [] as Card[],
  selected: 1,          // index into BUY_SIZES_USD, starts on $100
  result: '',
  buying: false,
  buyStarted: 0,
  holdSince: 0,
  wallet: null as BuyWallet | null,
  tgUser: '',
  ape: false,           // ape mode, set by the server (hello / settings); hidden, off by default
  upPastTop: [] as number[], // times of swipes up past $25 (three in a row = ape mode)
  aped: null as { cardId: string; sizeUsd: number } | null, // last successful buy, for the shades
  pendingSize: 0,
  quietUntil: 0,
  gramPerUsd: null as number | null, // testnet order size per $1, from the server
}

const actions = () => actionText(state.card!, { selected: state.selected, result: state.result, queued: state.queue.length, wallet: state.wallet, gramPerUsd: state.gramPerUsd })
const refreshActions = async () => { if (!(await setActions(actions()))) log('act update skipped') }

async function status(text: string) {
  statusEl.textContent = text.replace(/\n+/g, ' · ')
  await showStatus(text)
}

async function drawCard() {
  const c = state.card!
  statusEl.textContent = `card: $${c.facts.symbol}`
  const cv = document.createElement('canvas')
  const bodies = drawChart(cv, 288, 288, c.facts.candles, c.firstSeenAt, 24, state.ape ? METER_BAND : undefined)
  const ape = state.ape ? drawApe(cv, bodies, c.flags.length, state.aped?.cardId === c.id ? state.aped.sizeUsd : null) : 'off'
  mirror(cv)
  const ms = await showCard(cv, statsText(c), actions(), log)
  log(`card $${c.facts.symbol} drawn, image send ${Math.round(ms)}ms, ape ${ape}`)
}

const FULL_HEADER = 26 // px kept free above the full chart for its header line
/** One line on the full chart so a glance gives the scale: symbol, candles x timeframe, high and low. */
function fullHeader(cv: HTMLCanvasElement, c: Card) {
  const cs = c.facts.candles.slice(-48)
  if (cs.length < 2) return
  const gaps = cs.slice(1).map((k, i) => k.t - cs[i].t).sort((a, b) => a - b)
  const step = gaps[gaps.length >> 1]
  const tf = step >= 3_600_000 ? `${Math.round(step / 3_600_000)}h` : `${Math.max(1, Math.round(step / 60_000))}m`
  const hi = Math.max(...cs.map(k => k.h))
  const lo = Math.min(...cs.map(k => k.l))
  const g = cv.getContext('2d')!
  g.fillStyle = '#000'
  g.fillRect(0, 0, cv.width, FULL_HEADER - 2)
  g.fillStyle = 'rgb(221,221,221)'
  g.font = 'bold 18px monospace'
  g.textBaseline = 'top'
  g.fillText(`$${c.facts.symbol} · ${cs.length}×${tf} · H ${fmtUsd(hi)} L ${fmtUsd(lo)}`, 6, 4)
}

async function drawFull() {
  const c = state.card!
  const cv = document.createElement('canvas')
  drawChart(cv, 576, 288, c.facts.candles, c.firstSeenAt, 48, FULL_HEADER)
  fullHeader(cv, c)
  mirror(cv)
  log(`full chart send ${Math.round(await showFull(cv, log))}ms`)
}

async function open(card: Card) {
  state.card = card
  state.result = ''
  state.selected = 1
  state.quietUntil = Date.now() + QUIET_MS
  await drawCard()
}

// ---------- server messages ----------
async function onMessage(m: ServerMsg) {
  if (m.type === 'pong') return
  log('<-', m.type === 'card' ? `card ${m.card.facts.symbol}` : m)
  switch (m.type) {
    case 'hello':
      if (m.wallet) state.wallet = m.wallet
      if (typeof m.gramPerUsd === 'number') state.gramPerUsd = m.gramPerUsd
      if (typeof m.ape === 'boolean' && m.ape !== state.ape) {
        state.ape = m.ape
        if (currentPage() === 'card') await drawCard()
      }
      if (!m.paired) return status(pairCodeText(m.pairCode ?? '??????'))
      state.tgUser = m.tgUser ?? ''
      if (!state.card) await status(pairedText(state.tgUser, state.wallet))
      return
    case 'paired':
      state.tgUser = m.tgUser
      return status(pairedText(state.tgUser, state.wallet))
    case 'settings': {
      state.ape = m.ape
      if (currentPage() !== 'card') return
      const shown = `ape mode ${m.ape ? 'ON' : 'off'}`
      state.result = shown
      await drawCard()
      setTimeout(() => { if (state.result === shown) { state.result = ''; refreshActions() } }, APE_FLASH_MS)
      return
    }
    case 'wallet':
      state.wallet = m.wallet
      if (currentPage() === 'card' && !state.buying) return refreshActions()
      if (currentPage() === 'status' && state.tgUser) return status(pairedText(state.tgUser, state.wallet))
      return
    case 'card':
      if (state.card?.id === m.card.id) {   // same token again: fresh numbers, same place
        state.card = m.card
        if (currentPage() === 'card') await drawCard()
      } else if (state.card && state.buying) { // don't yank the card mid-buy
        state.queue.unshift(m.card)
      } else {
        if (state.card) state.queue.push(state.card)
        await open(m.card)
      }
      return
    case 'buy_result': {
      state.buying = false
      const shown = (m.ok ? '' : 'x ') + m.text
      state.result = shown
      await refreshActions()
      if (m.ok && state.pendingSize) {
        state.aped = { cardId: m.cardId, sizeUsd: state.pendingSize }
        if (state.ape && state.card?.id === m.cardId && currentPage() === 'card') await drawCard()
      }
      setTimeout(() => { if (state.result === shown) { state.result = ''; refreshActions() } }, RESULT_MS)
      return
    }
  }
}

// ---------- input ----------
function buy(confirmFlags: boolean) {
  const c = state.card
  if (!c || state.buying) return
  state.buying = true
  state.pendingSize = BUY_SIZES_USD[state.selected]
  state.result = `buying $${BUY_SIZES_USD[state.selected]} $${c.facts.symbol}…`
  refreshActions()
  if (!socket.send({ type: 'buy', cardId: c.id, sizeUsd: BUY_SIZES_USD[state.selected] as BuySize, confirmFlags })) {
    return buyFailed('x offline, reconnecting: try again')
  }
  const started = state.buyStarted = Date.now()
  setTimeout(() => { if (state.buying && state.buyStarted === started) buyFailed('x no answer: check /wallet before retrying') }, BUY_TIMEOUT_MS)
}

const BUY_TIMEOUT_MS = 30_000
function buyFailed(text: string) {
  state.buying = false
  state.pendingSize = 0
  state.result = text
  refreshActions()
  setTimeout(() => { if (state.result === text) { state.result = ''; refreshActions() } }, RESULT_MS)
}

async function swipe(dir: -1 | 1) {
  const last = BUY_SIZES_USD.length - 1
  if (dir === 1 && state.selected === last && state.queue.length) return open(state.queue.shift()!)
  if (dir === -1 && state.selected === 0) { // hidden: three swipes up past $25 within 2 s flips ape mode
    const now = Date.now()
    state.upPastTop = [...state.upPastTop.filter(t => now - t < APE_WINDOW_MS), now]
    if (state.upPastTop.length >= APE_SWIPES) {
      state.upPastTop = []
      socket.send({ type: 'set_ape', ape: !state.ape })
    }
    return
  }
  state.selected = Math.min(last, Math.max(0, state.selected + dir))
  state.result = ''
  await refreshActions()
}

bridge.onEvenHubEvent(async (e: any) => {
  if (!e.textEvent && !e.sysEvent) return
  const t = e.textEvent?.eventType ?? e.sysEvent?.eventType
  if (t === OsEventTypeList.IMU_DATA_REPORT) return
  const tap = t === undefined || t === OsEventTypeList.CLICK_EVENT
  const page = currentPage()

  if (page === 'full') { if (tap) { state.quietUntil = Date.now() + QUIET_MS; await drawCard() } return }
  if (page !== 'card' || !state.card) return

  switch (t) {
    case OsEventTypeList.SCROLL_TOP_EVENT: return swipe(-1)
    case OsEventTypeList.SCROLL_BOTTOM_EVENT: return swipe(1)
    case OsEventTypeList.DOUBLE_CLICK_EVENT:
      if (Date.now() < state.quietUntil) { log('double-tap ignored: card just opened'); return }
      if (state.card.flags.length) { state.result = 'flags: HOLD to buy'; return refreshActions() }
      return buy(false)
    case OsEventTypeList.LONG_PRESS_EVENT:
      state.holdSince = Date.now()
      return
    case OsEventTypeList.LONG_PRESS_RELEASE_EVENT:
      if (state.holdSince && Date.now() - state.holdSince >= HOLD_MS) buy(true)
      state.holdSince = 0
      return
    default:
      if (tap) await drawFull()
  }
})

// ---------- boot ----------
async function deviceId(): Promise<string> {
  let id = ''
  try { id = (await bridge.getLocalStorage('hu_device')) || '' } catch { /* first run */ }
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(id)) {
    id = 'g2' + Array.from(crypto.getRandomValues(new Uint8Array(10)), b => b.toString(16).padStart(2, '0')).join('')
    try { await bridge.setLocalStorage('hu_device', id) } catch { /* not persisted */ }
  }
  return id
}

await status('CAScope\n\nconnecting…')
const id = await deviceId()
log('device', id.slice(0, 4) + '…')
const socket = connect(`${BACKEND.replace(/^http/, 'ws')}/ws?device=${id}`, m => { onMessage(m) }, {
  log,
  onDrop: () => {
    if (state.buying) buyFailed('x connection dropped: check /wallet before retrying')
    if (!state.card) status('CAScope\n\nreconnecting…')
  },
})
