![CAScope: spot it, rug-check it, buy it](shots/hero.png)

**Spot a token call in Telegram, rug-check it on your Even G2, buy with a gesture.**

> **Even Realities Hackathon** (Even Realities × TVM Ventures × Daos Hub)
> **Tracks:** Track 2 · Crypto & DeFi (**Gram Wallet**) · Track 1 · Messaging & News (**Telegram**) · **Best Telegram Integration**
> **Demo Video:** [Watch on YouTube](https://youtu.be/6_HB59A_Jww) · **Live Bot:** [@CAScopeBot](https://t.me/CAScopeBot) · **G2 Package:** [Download `cascope.ehpk`](https://github.com/itsmetamike/cascope/releases/latest)

![CAScope live card on Even G2](shots/card_clean.png)

### What It Looks Like Inside Even G2 (3D Optical Waveguide POV)

[![CAScope Even G2 3D Optical Waveguide POV](shots/g2_pov_preview.gif)](https://github.com/itsmetamike/cascope/releases/download/v0.1.0/cascope_g2_3d.mp4)

_3D Three.js optical waveguide preview built from real Even Hub simulator captures (click for the [1080p MP4 with audio](https://github.com/itsmetamike/cascope/releases/download/v0.1.0/cascope_g2_3d.mp4))._

---

## Try It in 60 Seconds (No API Keys Needed)

The production backend (`https://cascope.brutuslabs.workers.dev`) and [@CAScopeBot](https://t.me/CAScopeBot) are live through judging.

**On Even G2 glasses:**
1. Download `cascope.ehpk` from the [Latest Release](https://github.com/itsmetamike/cascope/releases/latest) and install it via the Even Realities app.
2. Open CAScope on your G2 and DM the 6-digit `/pair <code>` to [@CAScopeBot](https://t.me/CAScopeBot).
3. Paste any TON token address (try `$NOT`: `EQAvlWFDxGF2lXm67y4yzC17wYKD9A0guwPkMs1gOsM__NOT`), add the bot to a group with `/watch`, or solo-track a mainnet trader with `/track <wallet> whale1`.

**On desktop (Even Hub simulator against the live backend):**
```bash
git clone https://github.com/itsmetamike/cascope && cd cascope
npm install
VITE_HU_BACKEND=https://cascope.brutuslabs.workers.dev npm run dev:app &
npm run sim
```
Send `/pair <code>` from the simulator lens to [@CAScopeBot](https://t.me/CAScopeBot), paste `$NOT` (`EQAvlWFDxGF2lXm67y4yzC17wYKD9A0guwPkMs1gOsM__NOT`), and swipe up 3× at `$25` to unlock Ape Mode. To test buys, send `/wallet` in DM to top up your isolated testnet buy wallet over TON Connect.

**Testnet funding:** Gram Wallet in Telegram is mainnet only. Use Tonkeeper switched to testnet, get free test GRAM from [@testgiver_ton_bot](https://t.me/testgiver_ton_bot), then send `/wallet` and connect Tonkeeper. 0.5 GRAM covers several buys.

---

## The Problem

Token calls hit Telegram all day. Checking one means pulling your phone out, pasting a contract address into a terminal bot, and squinting at a wall of numbers. Most calls die in that gap, and the rushed ones are often rugs.

**Who it's for:** Solo TON traders tracking smart wallets and members of TON trading groups or call channels who want to glance, rug-check, and act hands-free.

---

## Three Hands-Free Feeds (5-Surface Telegram Stack)

| Surface | How you use it | What lands on your Even G2 |
|---|---|---|
| **Watched Groups** | Add `@CAScopeBot` to a group you admin and send `/watch` | Any token address posted there arrives in ~1s, phone stays in your pocket |
| **Solo Wallet Tracker** | DM `/track <TON wallet> [label]` (up to 3 mainnet wallets) | Polls TonAPI every 60s for real DEX buys & sells (≥5 TON / ≥$20 USDT); skips noisy transfers and **auto-flags sells** (`wallet sold`) |
| **1-Tap Channel Forwards** | Forward a post from any channel you don't run to `@CAScopeBot` | Card arrives immediately tagged with the source channel (`seen 2x · TON Whale Calls`) |
| **Bot DM** | `/pair`, `/wallet`, `/withdraw`, `/track`, `/tracks`, `/untrack`, or paste any CA | Fast management and read-only checks (Solana & Ethereum CAs get read-only cards) |
| **Telegram Mini App** | Tap **Top up from Gram Wallet** inside `/wallet` | Opens a TON Connect Mini App to fund the glasses' spending limit once |

---

## Read & Write on Even G2 (576×288 Monochrome)

| Gesture | Action |
|---|---|
| **Glance** | 24-candle chart (`▲` marks when the token first reached you), price, mcap, liquidity, holders, top-10 wallet share, Jetton mint authority, deterministic rug flags, source, and live wallet balance |
| **Swipe** | Cycle preset sizes (`$25` / `$100` / `$250`); swiping past `$250` steps through queued burst cards (`+N`) so your view never floods |
| **Double-tap** | Buy immediately with zero phone confirmation, **only when there are zero rug flags** (guarded for 1.5s after a card opens or exits full chart) |
| **Hold ≥ 0.7 s** | Deliberate buy past rug flags (including tracked-wallet sells), never by accident |
| **Tap** | Toggle full-screen 48-candle chart with symbol, timeframe, and high/low scale header |
| **Swipe up ×3 at `$25`** | Hidden opt-in **Ape Mode** (off by default) |

### Live Simulator Captures (Funded TON Testnet Wallet + Real Mainnet Data)

| Solo `/track` (auto-flagged mainnet sell) | Full 48-candle chart with scale header | Flag gate (`double-tap` blocked) |
|---|---|---|
| ![Tracked wallet sell](shots/tracked_wallet.png) | ![Full 48-candle chart](shots/full_chart.png) | ![Rug flag gate](shots/flag_gate.png) |

| Ape Mode · `CLEAN` (spatially aware) | Ape Mode · `RUG?!` (smashes tallest candle) | Ape Mode · `APED $100` (signed testnet order) |
|---|---|---|
| ![Ape clean](shots/ape_clean.png) | ![Ape rug smash](shots/ape_rug.png) | ![Ape aped](shots/ape_aped.png) |

---

## Deterministic Rug Checks (Zero AI on Messages)

Every card runs **9 fixed, explainable rules**. No LLM reads your Telegram messages (Telegram API Terms 1.5) and no financial advice is generated:

1. `mint ON`: Jetton mint admin is not revoked
2. `top10 > 50%`: top 10 wallets hold > 50% of supply (DEX pools, vaults, and contracts are excluded)
3. `dev > 10%`: Jetton admin holds > 10% of supply
4. `low liq`: pool liquidity < $5,000
5. `<10m old`: deepest pool is under 10 minutes old
6. `<50 holders`: fewer than 50 Jetton holders
7. `ticker clone`: spoofed symbol matching a known token (`USDT`, `NOT`, `DOGS`) at a different address
8. `no market data`: missing price/liquidity/holder data
9. `wallet sold`: automatically attached when a `/track`ed mainnet wallet sells the token, blocking accidental double-tap buys into an exit

### Hidden Ape Mode (Spatially Aware Pixel Kaiju)

Off by default; toggle with 3 extra swipes up at `$25` (or `/ape` in DM). After the chart renders, the kaiju scans the lit 576×288 bitmap pixels and picks a spot covering **zero candles** while standing on a candle or the floor:
- **No flags (`CLEAN`):** lounges near the current price
- **1–2 flags (`SKETCHY`):** sweats next to the chart
- **3+ flags (`RUG?!`):** climbs and smashes the tallest candle with a maxed `DESTRUCTION` meter
- **After a buy (`APED $100` / `APED $25`):** puts on shades and raises its arms

---

## Architecture

```text
Telegram (Bot DM · /watch groups · channel forwards · /wallet Mini App)
   │ webhook                                        │ TON Connect (once)
   ▼                                                ▼
Cloudflare Worker                               Gram Wallet
   ├─ CA regex + TON checksum (zero AI)             │ one bounded top-up
   ├─ CoinGecko on-chain (GeckoTerminal fallback)   ▼
   ├─ TonAPI (holders, mint, 60s /track swaps)   Per-device W5 buy wallet
   ├─ 9 deterministic rug rules                     │ testnet hot wallet
   ▼                                                │ (mainnet path: W5 extensions)
DeviceHub Durable Object (1 per pair of glasses) ───┤
   │ WebSocket                                      ▼
   ▼                                            TON Blockchain
Even Hub App WebView (app/) ──BLE──▶ Even G2      ├─ Mainnet: read-only facts & /track swaps
                                                  └─ Testnet: signed orders & /withdraw
```

---

## Gram Wallet, Custody & Safety

- **Testnet only, no real money:** Live buys are real, signed TON testnet transactions from the per-device W5 buy wallet with the order (`CAScope BUY $100 NOT <CA>`) in the comment. Testnet sizing scales `$1 = 0.001 testnet GRAM` (`$100 = 0.10 GRAM`), displayed directly on every card (`bal 1.00 GRAM · $100=0.10`).
- **Why signed testnet orders instead of live testnet swaps:** The STON.fi v2.1 swap executor is built (`EXECUTOR=stonfi`), but STON.fi's testnet router has failed every transaction with exit code 9 since at least Oct 3, 2026 (including its own read-only methods). The live deployment uses `EXECUTOR=transfer` to sign verifiable on-chain order intents using the exact same W5 wallet and gesture flow.
- **Bounded spend & mainnet path:** Gram Wallet currently runs `tg-wallet-v1`, which has no extensions for capped delegated spend. Each pair of glasses therefore gets its own isolated W5 buy wallet funded once via TON Connect, strictly bounded by its balance, preset sizes, a `$500/day` cap, and `/withdraw` back to the original funding wallet read from the chain. On mainnet, the target design is a **W5 wallet extension** granting a capped spender directly from Gram Wallet (see [docs/FEATURE_REQUESTS.md](docs/FEATURE_REQUESTS.md)).
- **Bot only, zero secrets on device:** No MTProto user-account sessions, no AI on messages, and no wallet keys on the phone, glasses, or `.ehpk`.

See [docs/JUDGE_FAQ.md](docs/JUDGE_FAQ.md) for detailed answers to expected technical and product questions.

---

## Verified & Tested

- **Unit tests (`npm test`):** **26/26 passing**: CA detection, TON checksum validation, rug rules, daily spend policy, formatting, ape-mode spatial placement, and mainnet swap watcher parsing (`buy`/`sell`/noise-floor/transfer filtering).
- **Typecheck (`npm run typecheck`):** Clean TypeScript compilation across `shared/` and `worker/`.
- **Worker E2E (`npm run e2e`):** **43/43 passing** against local `wrangler dev`: pairing, per-device W5 wallets, TON Connect Mini App + manifest, withdraw guards, live TON/EVM cards, buy & flag gates, `/watch`/`/unwatch`, `/track`/`/tracks`/`/untrack`/`/dev/poll-tracks`, ape mode, and reconnect replay.
- **Live TON Testnet & Mainnet Verification:**
  - TON Connect top-up: `1.00 GRAM` from Tonkeeper testnet (event `f42f4b65…`)
  - Signed on-chain orders from glasses wallet [`0QBPIQ406AlJeQsv9Sua0h4E-gIqC6oshVjSAJZLTDK7ZFpn`](https://testnet.tonviewer.com/0QBPIQ406AlJeQsv9Sua0h4E-gIqC6oshVjSAJZLTDK7ZFpn): `#0` `$100 NOT` (`1dc0805d…`), `#1` `$25 STON`, `#2` `$25 GTA6`, `#3` `$100 NOT`
  - `/withdraw` back to funder: `1.0563 GRAM` (`CAScope withdraw`, event `b64da4d5…`)
  - Live mainnet `/track`: real DeDust/STON.fi sell detected from `whale3` (`UQBleR…qsev`) on `$WOLF`, auto-flagged `wallet sold`
- **Not yet tested:** Settled swap on STON.fi testnet (router down since Oct 3) and draw timing on physical Even G2 hardware (verified end-to-end on the official Even Hub simulator).

---

## Run Locally

Requires **Node 22+** (and Python 3 + Pillow if running simulator screenshot captures).

```bash
npm install
npm test                                          # 26 unit tests (shared/ + worker/)
npm run typecheck                                 # worker TypeScript check

# Start local worker in DEV_MODE (no Telegram bot token required)
printf 'DEV_MODE=1\nTG_WEBHOOK_SECRET=devsecret\n' > worker/.dev.vars
node scripts/new-testnet-wallet.mjs               # generates a local testnet buy-wallet seed
npm run dev:worker                                # http://127.0.0.1:8787

# Run 43 headless E2E checks against local worker
npm run e2e

# Optional: run G2 app + Even Hub simulator
npm run dev:app                                   # http://127.0.0.1:5173
npm run sim                                       # simulator with automation API on :9898
npm run e2e:sim                                   # drives simulator and captures shots
```

### Deploy to Cloudflare Workers

1. Create a bot with `@BotFather`.
2. Configure secrets in `worker/`:
   ```bash
   cd worker
   npx wrangler secret put TG_BOT_TOKEN
   npx wrangler secret put TG_WEBHOOK_SECRET
   npx wrangler secret put BUY_WALLET_SECRET
   npx wrangler secret put TONCENTER_KEY
   npx wrangler secret put TONAPI_KEY        # recommended for mainnet facts & /track
   npx wrangler secret put COINGECKO_KEY     # recommended for production rate limits
   ```
3. Set `PUBLIC_URL` in `worker/wrangler.toml`, deploy, and register webhook + bot command menus in one call:
   ```bash
   npx wrangler deploy
   curl -X POST https://<your-worker>/tg/setup -H "Authorization: Bearer <TG_WEBHOOK_SECRET>"
   ```
4. Build and pack the Even G2 app:
   ```bash
   cd ../app
   VITE_HU_BACKEND=https://<your-worker> npx vite build
   npx evenhub pack app.json dist
   ```

---

## Repository Layout

```text
shared/   CA detection, token model, 9 rug rules, buy policy, formatting, ape layout (+ unit tests)
worker/   Cloudflare Worker: Telegram bot, Directory & DeviceHub DOs, market data, mainnet swap watcher, W5 buy wallet, TON Connect Mini App
app/      Even G2 WebView app (Vite + Even Hub SDK): 576×288 bitmap chart renderer, gestures, WebSocket client
scripts/  e2e-worker, e2e-sim, capture-live, new-testnet-wallet, make-icon
video/    Code-rendered 1080p demo video pipeline (video.html, audio.mjs, render.mjs, real lens captures)
docs/     JUDGE_FAQ.md and FEATURE_REQUESTS.md (API feedback for Even Realities, Gram Wallet, Telegram)
shots/    Live simulator lens captures used in this README
```

---

## Built During the Hackathon

Built from scratch during the **Even Realities Hackathon** build week (**Nov 23–29, 2026**). Prior to Nov 23, only the concept and a throwaway API research prototype existed.

**Open-source libraries & APIs used:** `@evenrealities/even_hub_sdk`, `@ton/core`, `@ton/ton`, `@ton/crypto`, `@ston-fi/sdk`, `@tonconnect/ui`, Cloudflare Workers / Durable Objects, TonAPI, CoinGecko / GeckoTerminal on-chain APIs, Vite, Wrangler, Vitest.
