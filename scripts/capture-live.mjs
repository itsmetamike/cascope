// Live capture for the demo video: posts token calls to the LIVE bot webhook as if they came from
// AlphaChat (or a DM forward), drives the simulator's gestures, and saves named lens shots.
// Reads the webhook secret and chat ids from ~/.config/cascope (never printed).
// Usage: STEP=all node capture-live.mjs   (or STEP=not,burst,flag,full,ape,forward,withdraw)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const HOME = process.env.HOME
const env = Object.fromEntries(
  [readFileSync(`${HOME}/.config/cascope/prod.env`, 'utf8'), readFileSync(`${HOME}/.config/cascope/capture.env`, 'utf8')]
    .join('\n').split('\n').map(l => l.match(/^([A-Z_]+)="?([^"]*)"?$/)).filter(Boolean).map(m => [m[1], m[2]]),
)
const SECRET = env.TG_WEBHOOK_SECRET
const GROUP = Number(env.ALPHACHAT_ID)
const ME = { id: Number(env.STU_TG_ID), username: 'itsmetamike', first_name: 'Meta Mike' }
if (!SECRET || !GROUP || !ME.id) throw new Error('missing capture env')

const LIVE = 'https://cascope.brutuslabs.workers.dev'
const SIM = 'http://127.0.0.1:9898/api'
const OUT = new URL('../capture/shots', import.meta.url).pathname
mkdirSync(OUT, { recursive: true })
const sleep = ms => new Promise(r => setTimeout(r, ms))

let updateId = 700000000 + (Date.now() % 1e7)
async function post(message) {
  const r = await fetch(`${LIVE}/tg/webhook`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-telegram-bot-api-secret-token': SECRET },
    body: JSON.stringify({ update_id: updateId++, message: { message_id: updateId, date: Math.floor(Date.now() / 1000), ...message } }),
  })
  if (!r.ok) throw new Error(`webhook ${r.status}`)
}
const inGroup = text => post({ from: ME, chat: { id: GROUP, type: 'group', title: 'AlphaChat' }, text })
const dm = (text, extra = {}) => post({ from: ME, chat: { id: ME.id, type: 'private' }, text, ...extra })

const press = action => fetch(`${SIM}/input`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action }) })
const consoleLines = async () => (await (await fetch(`${SIM}/console`)).json()).entries.map(e => ({ id: e.id, text: String(e.message) }))
let cursor = 0
async function syncCursor() { const l = await consoleLines(); cursor = l.length ? l[l.length - 1].id + 1 : 0 }
async function waitFor(re, ms = 45000) {
  for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(300)) {
    const hit = (await consoleLines()).find(l => l.id >= cursor && re.test(l.text))
    if (hit) { cursor = hit.id + 1; return hit.text }
  }
  throw new Error(`no console line matching ${re}`)
}
async function shot(name) {
  const raw = `${OUT}/raw_${name}.png`
  writeFileSync(raw, Buffer.from(await (await fetch(`${SIM}/screenshot/glasses`)).arrayBuffer()))
  execFileSync('python3', ['-I', '-c', `
from PIL import Image, ImageChops
src = Image.open('${raw}').convert('RGBA')
_, gg, _, a = src.split()
g = ImageChops.multiply(gg, a)
z = Image.new('L', src.size)
Image.merge('RGB', (z, g, z)).resize((src.width * 2, src.height * 2), Image.NEAREST).save('${OUT}/${name}.png')`])
  console.log('shot', name, new Date().toISOString())
}
const log = (...a) => console.log('--', ...a)

const NOT = 'EQAvlWFDxGF2lXm67y4yzC17wYKD9A0guwPkMs1gOsM__NOT'
const BURST = [
  'EQCvxJy4eG8hyHBFsZ7eePxrRsUQSFE_jpptRAYBmcG_DOGS',
  'EQA2kCVNwVsil2EM2mB0SkXytxCqQjS4mttjDpnXmwG9T6bO',
  'EQCxE6mUtQJKFnGfaROTKOt1lZbDiiX1kCixRv7Nw2Id_sDs',
]
const steps = (process.env.STEP ?? 'all').split(',')
const want = s => (steps.includes('all') && s !== 'withdraw') || steps.includes(s) // withdraw empties the wallet: only on request

await syncCursor()

if (want('apeoff')) { await dm('/ape off'); await sleep(2500) }
if (want('home')) await shot('00_home')

if (want('not')) { // 0:12 a call lands in the watched group; 0:30 double-tap buys
  log('NOT call in AlphaChat')
  await inGroup(`🚀 CA: ${NOT}`)
  await waitFor(/card \$NOT drawn/)
  await sleep(900)
  await shot('01_not_card')
  await sleep(1200) // double-tap is ignored for 1.5 s after a card opens
  await press('double_click') // $100 is selected by default
  await sleep(250)
  await shot('02_not_buying')
  const r = await waitFor(/buy_result/)
  log(r.slice(0, 160))
  await sleep(500)
  await shot('03_not_bought')
  await sleep(6500)
  await shot('04_not_after')
}

if (want('full')) { // 1:28 full chart
  await press('click')
  await waitFor(/full chart send/)
  await sleep(800)
  await shot('05_full')
  await sleep(1500)
  await press('click')
  await sleep(1500)
}

if (want('burst')) { // 1:00 burst queue
  log('burst of three')
  for (const ca of BURST) { await inGroup(ca); await sleep(700) }
  await sleep(4000)
  await shot('06_burst_plus')
  await press('up') // back to $25 ... then walk down past $250 to the next card
  await sleep(300)
  await press('down'); await sleep(300); await press('down'); await sleep(300)
  await shot('07_burst_at250')
  await press('down')
  await sleep(1500)
  await shot('08_burst_next')
  await press('down'); await sleep(300); await press('down')
  await sleep(1500)
  await shot('09_burst_next2')
}

if (want('flag')) { // 1:10 fresh launch: flags block double-tap, hold buys
  let pools = {}
  for (let i = 0; i < 4 && !pools.data; i++) {
    if (i) await sleep(5000)
    pools = await (await fetch('https://api.geckoterminal.com/api/v2/networks/ton/new_pools?page=1')).json().catch(() => ({}))
  }
  // a plain ASCII ticker so it reads on the lens (scam launches love Unicode look-alikes)
  const fresh = pools.data?.filter(p => /^[A-Za-z0-9$]{2,10} \//.test(p.attributes?.name ?? ''))
    .map(p => p.relationships.base_token.data.id.replace(/^ton_/, '')).find(a => /^[EU]Q/.test(a))
  if (!fresh) throw new Error('no fresh pool')
  log('fresh', fresh)
  writeFileSync(`${OUT}/fresh.txt`, fresh + '\n')
  await syncCursor()
  await inGroup(`new launch 👀 ${fresh}`)
  const drawn = await waitFor(/card \$\S+ drawn/)
  log(drawn)
  await sleep(1500) // a new call opens at once; the previous card waits in the queue
  await shot('10_flag_card')
  await press('up'); await sleep(300) // $25 for the deliberate buy
  await press('double_click')
  await sleep(1000)
  await shot('11_flag_gate')
  await sleep(2500)
  await press('long_press')
  await sleep(900)
  await press('long_press_release')
  const r = await waitFor(/buy_result/)
  log(r.slice(0, 160))
  await sleep(500)
  await shot('12_flag_hold_bought')
  await sleep(7000)
}

if (want('ape')) { // 1:37 ape mode reveal on the flagged card, then clean NOT and APED
  await press('up'); await sleep(250); await press('up'); await sleep(250)
  for (let i = 0; i < 3; i++) { await press('up'); await sleep(250) }
  await waitFor(/ape (rug|sketchy|clean|aped)/)
  await sleep(900)
  await shot('13_ape_flag')
  await sleep(3000)
  await shot('14_ape_flag_settled')
  log('NOT again for ape clean')
  await sleep(10000) // buy wallet send gap
  await syncCursor()
  await inGroup(NOT)
  await waitFor(/card \$NOT drawn/)
  await sleep(1000)
  await shot('15_ape_not_clean')
  await sleep(1000)
  await press('double_click')
  const r = await waitFor(/buy_result/)
  log(r.slice(0, 160))
  await sleep(1500)
  await shot('16_ape_aped')
  await sleep(7000)
  await shot('17_ape_aped_settled')
  for (let i = 0; i < 5; i++) { await press('up'); await sleep(250) } // switch it back off
  await sleep(1500)
}

if (steps.includes('rug')) { // ape reveal: an unbought fresh launch with 3+ flags, kaiju smashing
  await dm('/ape on'); await sleep(2500)
  let pools = {}
  for (let i = 0; i < 4 && !pools.data; i++) {
    if (i) await sleep(5000)
    pools = await (await fetch('https://api.geckoterminal.com/api/v2/networks/ton/new_pools?page=1')).json().catch(() => ({}))
  }
  const cands = (pools.data ?? []).filter(p => /^[A-Za-z0-9$]{2,10} \//.test(p.attributes?.name ?? ''))
    .map(p => p.relationships.base_token.data.id.replace(/^ton_/, '')).filter(a => /^[EU]Q/.test(a)).slice(0, 10)
  let hit = null
  for (const a of cands) {
    await syncCursor()
    await inGroup(`fresh launch 🚀 ${a}`)
    const line = await waitFor(/card \$\S+ drawn.*ape \w+/).catch(() => '')
    log(line)
    if (/ape rug/.test(line)) { hit = a; break }
    await sleep(1500)
  }
  if (hit) {
    writeFileSync(`${OUT}/rug.txt`, hit + '\n')
    await sleep(1200)
    await shot('13r_ape_rug')
    await sleep(2500)
    await shot('14r_ape_rug_settled')
  } else log('no 3+ flag launch in this page')
  await dm('/ape off'); await sleep(2500)
}

if (want('forward')) { // 1:32 channel forward to the bot
  await dm(`🔥 next 100x ${BURST[1]}`, { forward_origin: { type: 'channel', chat: { id: -1001234, type: 'channel', title: 'TON Whale Calls' }, date: Math.floor(Date.now() / 1000) } })
  await sleep(4000)
  await shot('18_forward_card')
}

if (steps.includes('track')) { // live tracked-wallet swap capture (read-only mainnet, no funds needed)
  const wallet = process.env.TRACK_WALLET
  const label = process.env.TRACK_LABEL ?? 'whale1'
  if (!wallet) throw new Error('set TRACK_WALLET=<mainnet TON address>')
  log('tracking', label, wallet)
  await dm('/ape off'); await sleep(1500)
  await syncCursor()
  await dm(`/track ${wallet} ${label}`)
  log('waiting up to 180s for a real DEX swap (buy or sell) from', label)
  const drawn = await waitFor(/card \$\S+ drawn/, 180000)
  log('tracked card:', drawn)
  await sleep(1200)
  await shot('20_tracked_wallet')
  await dm(`/untrack ${label}`)
}

if (want('withdraw')) { // 2:21 everything back to the funder (Tonkeeper)
  await sleep(12000)
  await dm('/withdraw')
  await sleep(15000)
  await shot('19_after_withdraw')
}
log('done')
