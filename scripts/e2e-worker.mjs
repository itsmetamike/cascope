// Headless end-to-end run against `wrangler dev` with DEV_MODE=1 (fake Telegram updates).
// Covers: pairing, buy wallet + top-up page, withdraw guards, CA card, buy gates, group watch.
// Usage: node scripts/e2e-worker.mjs [TON CA]
const BASE = process.env.HU_BASE ?? 'http://127.0.0.1:8787'
const WS_BASE = BASE.replace(/^http/, 'ws')
const CA = process.argv[2] ?? 'EQAvlWFDxGF2lXm67y4yzC17wYKD9A0guwPkMs1gOsM__NOT'
const PEPE = '0x6982508145454Ce325dDbE47a25d4ec3d2311933' // Ethereum: read-only card

let failures = 0
const check = (cond, what) => { console.log(`${cond ? 'PASS' : 'FAIL'} ${what}`); if (!cond) failures++ }
const sleep = ms => new Promise(r => setTimeout(r, ms))

// ---- fake Telegram ----
let updateId = 1
const me = { id: 4242, username: 'e2e_user', first_name: 'E2E' }
const dmChat = { id: me.id, type: 'private' }
const group = { id: -100777, type: 'supergroup', title: 'TON Alpha Group' }
async function tg(chat, from, text, extra = {}) {
  const r = await fetch(`${BASE}/dev/update`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ update_id: updateId++, message: { message_id: updateId, from, chat, text, ...extra } }),
  })
  return ((await r.json()).replies ?? []).join('\n')
}
const dm = (text, extra) => tg(dmChat, me, text, extra)

// ---- a pair of glasses ----
function glasses(deviceId) {
  const inbox = []
  const ws = new WebSocket(`${WS_BASE}/ws?device=${deviceId}`)
  ws.onmessage = e => inbox.push(JSON.parse(e.data))
  return {
    ready: new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej }),
    send: m => ws.send(JSON.stringify(m)),
    close: () => ws.close(),
    inbox,
    async next(type, ms = 30000) {
      for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(200)) {
        const i = inbox.findIndex(m => m.type === type)
        if (i >= 0) return inbox.splice(i, 1)[0]
      }
      throw new Error(`timeout waiting for ${type}`)
    },
  }
}

const deviceId = 'e2e' + Math.random().toString(36).slice(2, 12)
const g = glasses(deviceId)
await g.ready

// 1. pairing
const hello = await g.next('hello')
check(!hello.paired && /^\d{6}$/.test(hello.pairCode), `unpaired hello carries a code (${hello.pairCode})`)
check(/unknown or expired/.test(await dm('/pair 000000')), 'wrong code is refused')
await dm(`/pair ${hello.pairCode}`)
check((await g.next('paired')).tgUser === '@e2e_user', 'paired as @e2e_user')
check(/unknown or expired/.test(await dm(`/pair ${hello.pairCode}`)), 'a code works only once')
check(hello.ape === false, 'ape mode is off by default')

// 2. buy wallet + Gram Wallet top-up
const addr = hello.wallet?.address
check(/^0Q[A-Za-z0-9_-]{46}$/.test(addr ?? ''), `hello has a non-bounceable testnet buy wallet (${addr})`)
const bal = await g.next('wallet')
check(bal.wallet.address === addr && typeof bal.wallet.balance === 'number', `balance pushed (${bal.wallet.balance} GRAM)`)
const other = glasses(deviceId + 'x')
await other.ready
check((await other.next('hello')).wallet.address !== addr, 'another pair of glasses gets a different wallet')
other.close()

const walletReply = await dm('/wallet')
check(walletReply.includes(addr) && /Balance: [\d.?]+ GRAM/.test(walletReply), '/wallet shows address and balance')
const topupUrl = walletReply.match(/\((http\S+\/topup\?t=[0-9a-f]{32})\)/)?.[1]
check(!!topupUrl && !topupUrl.includes(deviceId), 'top-up link uses an opaque token, not the device id')
const page = await (await fetch(topupUrl)).text()
check(page.includes('@tonconnect/ui@5.0.2') && page.includes("network: '-3'") && page.includes('tonconnect-manifest.json'), 'top-up page loads TON Connect on testnet')
check((await (await fetch(topupUrl.replace('/topup?', '/topup/info?'))).json()).address === addr, 'top-up targets this device\'s wallet')
check((await fetch(`${BASE}/topup/info?t=${'0'.repeat(32)}`)).status === 404, 'unknown top-up token is refused')
const manifest = await (await fetch(`${BASE}/tonconnect-manifest.json`)).json()
const icon = await fetch(manifest.iconUrl)
check(manifest.name === 'CAScope' && icon.ok && icon.headers.get('content-type') === 'image/png', 'TON Connect manifest and icon are served')
check((await fetch(topupUrl.replace('/topup?', '/topup/notify?'), { method: 'POST' })).ok, 'top-up notify starts the chain watch')
const wd = await dm('/withdraw')
console.log('  withdraw said:', wd)
check(bal.wallet.balance > 0.02 || /nothing to withdraw|no funder/.test(wd), 'withdraw from an empty wallet refuses cleanly')
check(/not a valid TON address/.test(await dm('/withdraw nope')), 'withdraw to a bad address is refused')

// 3. a CA forwarded from a channel
const t0 = Date.now()
const routed = await dm(`gem alert 🚀 CA: ${CA}`, { forward_origin: { type: 'channel', chat: { title: 'Alpha Calls' } } })
const { card } = await g.next('card')
const f = card.facts
console.log(`  card in ${Date.now() - t0}ms: ${f.symbol} price=${f.priceUsd} mcap=${f.mcapUsd} liq=${f.liquidityUsd} holders=${f.holders} top10=${f.top10Pct?.toFixed(1)} mint=${f.mintable} candles=${f.candles.length}`)
console.log('  flags:', card.flags.map(x => x.label).join(', ') || 'none')
check(card.id === `ton:${CA}` && f.tradable, 'TON card for the forwarded CA')
check(card.sightings[0].chatTitle === 'Alpha Calls', 'card remembers the source channel')
check(routed.startsWith('→ glasses:'), `bot confirms in the DM (${routed})`)
check(/Not paired/.test(await tg({ id: 5151, type: 'private' }, { id: 5151, first_name: 'Stranger' }, CA)), 'unpaired user gets told to pair')

// 4. buy gates
g.send({ type: 'buy', cardId: card.id, sizeUsd: 100, confirmFlags: false })
const b1 = await g.next('buy_result')
console.log('  buy (double-tap):', b1.ok, b1.text.replace('\n', ' '))
if (card.flags.length) {
  check(!b1.ok && /hold to confirm/.test(b1.text), 'flagged token: double-tap is blocked')
  g.send({ type: 'buy', cardId: card.id, sizeUsd: 100, confirmFlags: true })
  const b2 = await g.next('buy_result')
  console.log('  buy (hold):', b2.ok, b2.text.replace('\n', ' '))
  check(b2.ok || /^low: .*\/wallet/s.test(b2.text), 'hold goes through the gate')
} else if (/^low: /.test(b1.text)) {
  check(/\/wallet/.test(b1.text), 'unfunded wallet points to /wallet')
} else {
  check(b1.ok, 'clean token buys on double-tap')
}
g.send({ type: 'buy', cardId: card.id, sizeUsd: 999, confirmFlags: true })
check((await g.next('buy_result')).text === 'bad size', 'off-preset size is refused')
g.send({ type: 'buy', cardId: 'ton:nope', sizeUsd: 25, confirmFlags: true })
check((await g.next('buy_result')).text === 'card expired', 'unknown card is refused')

// 5. group watch
const caller = { id: 999, username: 'caller' }
await tg(group, me, '/watch')
await tg(group, caller, `pepe still alive ${PEPE}`)
const gc = (await g.next('card')).card
check(gc.sightings.at(-1).chatTitle === 'TON Alpha Group', `group CA reached the glasses (${gc.facts.symbol})`)
check(gc.facts.tradable === false, 'EVM card is read-only')
g.send({ type: 'buy', cardId: gc.id, sizeUsd: 25, confirmFlags: true })
check(/read-only/.test((await g.next('buy_result')).text), 'buy refused on a read-only chain')
await tg(group, me, '/unwatch')
await tg(group, caller, `again ${PEPE}`)
await sleep(4000)
check(!g.inbox.some(m => m.type === 'card'), 'no cards after /unwatch')

// 6. wallet tracking (/track, /tracks, /untrack)
check(/Not tracking any wallets/.test(await dm('/tracks')), '/tracks starts empty')
check(/not a valid TON address/.test(await dm('/track not-an-addr')), '/track refuses bad TON address')
const t1 = await dm(`/track ${CA} whale1`)
check(/Tracking whale1/.test(t1) && /buys & sells/.test(t1), '/track accepts valid TON wallet with label')
check(/whale1/.test(await dm('/tracks')), '/tracks lists tracked wallet')
const t1u = await dm(`/track ${CA} alpha`)
check(/Updated label for alpha/.test(t1u), '/track updates label for existing wallet')
await dm(`/track EQCvxJy4eG8hyHBFsZ7eePxrRsUQSFE_jpptRAYBmcG_DOGS w2`)
await dm(`/track EQA2kCVNwVsil2EM2mB0SkXytxCqQjS4mttjDpnXmwG9T6bO w3`)
check(/Limit is 3/.test(await dm(`/track EQCxE6mUtQJKFnGfaROTKOt1lZbDiiX1kCixRv7Nw2Id_sDs w4`)), '/track enforces 3-wallet limit')
check((await fetch(`${BASE}/dev/poll-tracks?device=${deviceId}`, { method: 'POST' })).ok, '/dev/poll-tracks runs cleanly')
check(/Stopped tracking alpha/.test(await dm('/untrack alpha')), '/untrack removes by label')
check(/Stopped tracking all 2/.test(await dm('/untrack all')), '/untrack all clears remaining wallets')
check(/Not tracking any wallets/.test(await dm('/tracks')), '/tracks empty after /untrack all')

// 7. ape mode: the hidden glasses gesture sends set_ape; /ape in the bot is the backup
g.send({ type: 'set_ape', ape: true })
check((await g.next('settings')).ape === true, 'glasses gesture switches ape mode on')

// 7. reconnect gets the latest card and settings back
g.close()
const again = glasses(deviceId)
await again.ready
const back = await again.next('hello')
check(back.paired === true, 'reconnect: still paired')
check(back.ape === true, 'reconnect: ape mode stays on')
check((await again.next('card')).card.id === gc.id, 'reconnect: newest card replayed')
check(/^Ape mode off\b/.test(await dm('/ape')) && (await again.next('settings')).ape === false, '/ape in the bot switches it back off')
again.close()

console.log(failures ? `\n${failures} FAILED` : '\nall passed')
process.exit(failures ? 1 : 0)
