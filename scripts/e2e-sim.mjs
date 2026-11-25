// Drives the Even Hub simulator (automation port 9898) against the local worker (DEV_MODE=1)
// and saves glasses screenshots to shots/. Needs: wrangler dev, vite, simulator all running.
// Usage: node scripts/e2e-sim.mjs
import { writeFileSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const SIM = 'http://127.0.0.1:9898/api'
const WORKER = 'http://127.0.0.1:8787'
const sleep = ms => new Promise(r => setTimeout(r, ms))

const press = action => fetch(`${SIM}/input`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action }) })
const consoleLines = async () => (await (await fetch(`${SIM}/console`)).json()).entries.map(e => ({ id: e.id, text: String(e.message) }))

let updateId = Date.now() % 1e6
const me = { id: 777001, username: 'stu_demo', first_name: 'Stu' }
const dm = (text, extra = {}) => fetch(`${WORKER}/dev/update`, {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ update_id: updateId++, message: { message_id: updateId, from: me, chat: { id: me.id, type: 'private' }, text, ...extra } }),
})
// up to $25, then three more swipes up within 2 s
async function apeGesture() {
  for (let i = 0; i < 5; i++) { await press('up'); await sleep(250) }
}
const fromChannel = title => ({ forward_origin: { type: 'channel', chat: { title } } })

// The simulator keeps its console across runs, so only lines after the last match count.
let cursor = 0
async function waitFor(re, ms = 30000) {
  for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(400)) {
    const lines = await consoleLines()
    const hit = lines.find(l => l.id >= cursor && re.test(l.text))
    if (hit) { cursor = hit.id + 1; return hit.text }
  }
  throw new Error(`no console line matching ${re}`)
}

// Raw screenshots are alpha masks; render them green on black at 2x like the real display.
mkdirSync('shots', { recursive: true })
// SHOT_ONLY=04c_aped saves just those shots (the aped frame needs a run against a DRY RUN worker)
const only = process.env.SHOT_ONLY?.split(',')
async function shot(name) {
  if (only && !only.includes(name)) return
  writeFileSync(`shots/raw_${name}.png`, Buffer.from(await (await fetch(`${SIM}/screenshot/glasses`)).arrayBuffer()))
  execFileSync('python3', ['-I', '-c', `
from PIL import Image, ImageChops
src = Image.open('shots/raw_${name}.png').convert('RGBA')
_, gg, _, a = src.split()
g = ImageChops.multiply(gg, a)
z = Image.new('L', src.size)
Image.merge('RGB', (z, g, z)).resize((src.width * 2, src.height * 2), Image.NEAREST).save('shots/${name}.png')`])
  console.log('shot', name)
}

// 1. pairing
const hello = await waitFor(/"pairCode":"\d{6}"|"paired":true/)
const code = hello.match(/"pairCode":"(\d{6})"/)?.[1]
if (code) { // already-paired runs get the last card replayed at once, so there's no pairing screen to shoot
  await sleep(800)
  await shot('01_pair')
  await dm(`/pair ${code}`)
  await waitFor(/"type":"paired"/)
  await sleep(800)
  await shot('02_paired')
}

// 2. a clean CA from a channel: card, then the hidden gesture (three swipes up past $25) for ape mode
await dm('/ape off') // start from the default, whatever an earlier run left behind
await dm('🚀 CA: EQAvlWFDxGF2lXm67y4yzC17wYKD9A0guwPkMs1gOsM__NOT', fromChannel('Alpha Calls'))
await waitFor(/card \$NOT drawn.*ape off/)
await sleep(800)
await shot('03_card_clean')
await apeGesture()
await waitFor(/card \$NOT drawn.*ape clean/)
await sleep(800)
await shot('03b_ape_on')
await sleep(2600) // the "ape mode ON" line clears
await press('down')
await press('down')
await sleep(600)
await press('double_click')
const bought = await waitFor(/buy_result/)
await sleep(600)
await shot('04_bought')
if (/"ok":true/.test(bought)) { // ape mode: shades and the APED stamp
  await waitFor(/ape aped/)
  await sleep(800)
  await shot('04c_aped')
}
await sleep(6500) // the result line clears after 6 s
await shot('04b_balance')
await press('click')
await waitFor(/full chart send/)
await sleep(800)
await shot('05_full')
await press('click')
await sleep(1500)

// 3. a fresh TON launch, likely flagged: double-tap blocked, hold buys
let pools = {}
for (let i = 0; i < 4 && !pools.data; i++) {
  if (i) await sleep(5000) // GeckoTerminal free tier rate limit
  pools = await (await fetch('https://api.geckoterminal.com/api/v2/networks/ton/new_pools?page=1')).json().catch(() => ({}))
}
const fresh = pools.data?.map(p => p.relationships.base_token.data.id.replace(/^ton_/, '')).find(a => /^[EU]Q/.test(a))
if (!fresh) { console.log('SKIP fresh-launch steps: GeckoTerminal gave no pools'); process.exit(0) }
console.log('fresh token', fresh)
await dm(`new launch ${fresh}`, fromChannel('TON Degens'))
await waitFor(/card \$\S+ drawn/)
await sleep(1500)
await shot('06_card_fresh')
await press('double_click')
await sleep(1200)
await shot('07_flag_gate')
await press('long_press')
await sleep(900)
await press('long_press_release')
await sleep(2500)
await shot('08_hold_buy')

// 4. the same hidden gesture switches ape mode back off (the default)
await apeGesture()
await waitFor(/drawn.*ape off/)
await sleep(800)
await shot('09_ape_off')

console.log((await consoleLines()).filter(l => l.id >= 0 && /send|buy|card|<-/.test(l.text)).slice(-12).map(l => l.text).join('\n'))
