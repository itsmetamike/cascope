// Top-up Mini App, opened from the bot's "Top up from Gram Wallet" button. It connects Gram
// Wallet (or any TON wallet) through TON Connect and sends one transfer to this device's buy
// wallet. The page is untrusted: the Worker only hears "something was sent", then reads the
// balance and the funder from the chain itself.
import icon from '../assets/icon.png'

export const PRESETS_GRAM = [0.5, 1, 1.5] // testnet sizing: $1 = 0.001 GRAM, so 1 GRAM covers ten $100 orders

export const iconResponse = () =>
  new Response(icon, { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=86400' } })

export const tonConnectManifest = (origin: string) => ({ url: origin, name: 'CAScope', iconUrl: `${origin}/icon.png` })

const CSS = `
:root{--bg:#000;--fg:#f2f2f2;--dim:#8d8d8d;--acc:#c6ff1a;--panel:#121212;--line:#2c2c2c}
*{box-sizing:border-box}
body{margin:0;padding:20px 16px;background:var(--bg);color:var(--fg);font:16px/1.45 -apple-system,system-ui,sans-serif}
h1{font-size:21px;margin:0 0 6px}
.lead{color:var(--dim);margin:0 0 18px}
.panel{background:var(--panel);border-radius:14px;padding:14px;margin-bottom:12px}
.label{font-size:13px;color:var(--dim);margin-bottom:6px}
.big{font-size:30px;color:var(--acc);font-variant-numeric:tabular-nums}
.addr{font:12px ui-monospace,monospace;color:var(--dim);word-break:break-all}
.sizes{display:flex;gap:8px}
.sizes button{flex:1}
button{font:inherit;color:var(--fg);background:#000;border:1px solid var(--line);border-radius:10px;padding:12px}
button.on{border-color:var(--acc);color:var(--acc)}
#send{width:100%;background:var(--acc);color:#000;border:0;font-weight:700}
button:disabled{opacity:.4}
#note{min-height:22px;margin-top:10px;color:var(--dim)}`

export function topupPage(origin: string, token: string): string {
  const cfg = JSON.stringify({ origin, token, presets: PRESETS_GRAM })
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Fund your glasses</title>
<script src="https://telegram.org/js/telegram-web-app.js"></script>
<script src="https://unpkg.com/@tonconnect/ui@5.0.2/dist/tonconnect-ui.min.js"></script>
<style>${CSS}</style></head><body>
<h1>Fund your glasses</h1>
<p class="lead">One transfer from Gram Wallet. The glasses can only spend what you send here, and /withdraw in the bot sends back whatever is left.</p>
<div class="panel"><div class="label">Buy wallet balance</div><div class="big" id="bal">…</div><div class="addr" id="addr"></div></div>
<div class="panel"><div class="label">Amount (testnet GRAM)</div><div class="sizes" id="sizes"></div></div>
<div id="connect" style="margin-bottom:12px"></div>
<button id="send" disabled>Connect a wallet first</button>
<div id="note"></div>
<script>
const CFG = ${cfg}
const el = id => document.getElementById(id)
const api = p => CFG.origin + '/topup/' + p + '?t=' + CFG.token
let amount = CFG.presets[1], wallet = null
try { Telegram.WebApp.ready(); Telegram.WebApp.expand() } catch (e) {}

for (const a of CFG.presets) {
  const b = document.createElement('button')
  b.textContent = a + ' GRAM'
  b.className = a === amount ? 'on' : ''
  b.onclick = () => { amount = a; for (const x of el('sizes').children) x.className = x === b ? 'on' : '' }
  el('sizes').append(b)
}

async function refresh() {
  const r = await fetch(api('info'))
  if (!r.ok) { el('note').textContent = 'link expired: send /wallet in the bot again'; return null }
  wallet = await r.json()
  el('addr').textContent = wallet.address
  el('bal').textContent = wallet.balance == null ? '?' : wallet.balance.toFixed(2) + ' GRAM'
  return wallet.balance
}

const tc = new TON_CONNECT_UI.TonConnectUI({ manifestUrl: CFG.origin + '/tonconnect-manifest.json', buttonRootId: 'connect' })
tc.onStatusChange(w => { el('send').disabled = !w; el('send').textContent = w ? 'Send to glasses' : 'Connect a wallet first' })

el('send').onclick = async () => {
  if (!wallet) return
  el('send').disabled = true
  el('note').textContent = 'confirm in your wallet…'
  try {
    await tc.sendTransaction({
      validUntil: Math.floor(Date.now() / 1000) + 300,
      network: '-3',
      messages: [{ address: wallet.address, amount: String(Math.round(amount * 1e9)) }],
    })
    el('note').textContent = 'sent, watching the chain…'
    fetch(api('notify'), { method: 'POST' })
    const before = wallet.balance
    for (let i = 0; i < 24; i++) {
      await new Promise(r => setTimeout(r, 5000))
      if ((await refresh()) !== before) { el('note').textContent = 'funded ✓ your glasses have it'; break }
    }
  } catch (e) {
    el('note').textContent = 'cancelled'
  }
  el('send').disabled = false
}
refresh()
</script></body></html>`
}
