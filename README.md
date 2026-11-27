# CAScope

**A contract address lands in Telegram. Your Even G2 shows the chart, the facts and the rug flags. You buy with a gesture, from a wallet you funded once with Gram Wallet. Glasses-only buys: no phone confirmation per trade.**

Tracks: Gram Wallet (TON), plus Messaging & News (Telegram bot). Also entered for Best Telegram.

![card](shots/03_card_clean.png)

## Problem

Token calls arrive in Telegram all day. Checking one means taking the phone out, opening a terminal bot, pasting the address and reading a wall of numbers. Most calls die in that gap, and the ones people act on in a hurry are often rugs.

## Who it's for

People in TON trading groups and call channels who already forward CAs to bots, and who want to glance and decide instead of stopping what they're doing.

## How it works

```
Telegram ──forward / paste CA──▶ @CAScopeBot ──webhook──▶ Cloudflare Worker
                                                            │ find CA (regex + TON checksum, no AI)
                                                            │ facts: TonAPI + GeckoTerminal (read-only)
                                                            │ rug flags (fixed thresholds)
                                                            ▼
                                       DeviceHub Durable Object (one per pair of glasses)
                                                            │ WebSocket
                                                            ▼
                         Even Realities app WebView (app/) ──BLE──▶ G2: chart + stats + actions
                                                            │ double-tap / hold
                                                            ▼
                         per-device buy wallet ──signed buy order──▶ TON testnet
                                    ▲
     Gram Wallet ──TON Connect (bot Mini App, /wallet)──┘   one top-up = the spending limit
```

| On the glasses | |
|---|---|
| Pair | open the app, send the `/pair 123456` it shows to the bot |
| Card | 24-candle chart (hollow up, solid down, ▲ where it first reached you), then symbol · chain · pool age, price, mcap, liquidity, holders, top-10 share, mint state, flags, where you saw it |
| Swipe | $25 / $100 / $250; swiping past $250 opens the next queued card |
| Double-tap | buy, only when there are no flags |
| Hold ≥ 0.7 s | buy past flags, on purpose |
| Tap | full-screen 48-candle chart |

**Rug flags:** mint still on, top 10 > 50%, admin holds > 10%, liquidity < $5K, pool < 10 min old, < 50 holders, ticker copied from a known token, no market data, or `wallet sold` (automatically attached when a tracked wallet sells a token, so double-tap buy is blocked on an exit).

**Wallet tracking (solo mode):** DM `/track <TON wallet> [label]` to watch up to 3 TON mainnet wallets (read-only, polled every 60s via TonAPI). Real DEX buys and sells above the noise floor (≥5 TON / ≥$20 USDT) flow straight through the card, rug-check and queue pipeline (`seen 1x · whale1 bought` / `whale1 sold`), while transfers and dust swaps are skipped. Manage with `/tracks` and `/untrack <label|address|all>`.

**Ape mode** (hidden, off by default): on a card, swipe up three more times once you're at $25, within 2 seconds. A pixel kaiju moves onto the chart and reacts to the rug check, with a verdict stamp and a DESTRUCTION meter. The same gesture switches it off. Swiping up at $25 does nothing else, so it can't trigger a buy or happen by accident.

| Verdict | Monster | Stamp |
|---|---|---|
| no flags | lounges on a candle top near the current price | CLEAN |
| 1–2 flags | sweating | SKETCHY |
| 3+ flags | climbs the tallest candle and smashes it | RUG?! |
| after a buy | shades, arms up | APED $100 |

The monster is spatially aware: after the chart is drawn, it reads which pixels are lit (candles, wicks, the price line, the ▲ marker) and picks a spot that covers none of them while standing on a candle or the floor. The stamp goes wherever it hides the least chart. It's all drawn into the two chart images the card already sends, so ape mode adds no extra image sends; a successful buy redraws the card once.

| | |
|---|---|
| ![ape clean](shots/03b_ape_on.png) | ![ape rug](shots/10_ape_climb.png) |
| ![aped](shots/04c_aped.png) | ![ape off](shots/09_ape_off.png) |

**Chains:** TON cards can buy (testnet). Solana and Ethereum CAs get read-only cards, because Gram Wallet only transacts on TON.

**Telegram:** DM the bot a CA (forwarded or pasted), or add it to a group you admin and send `/watch` (`/unwatch` to stop). `/wallet` shows the buy wallet with a **Top up from Gram Wallet** button, and `/withdraw [address]` sends everything back.

## Gram Wallet: funds once, the glasses spend

Gram Wallet runs `tg-wallet-v1`, which has no extensions, so it can't approve a capped spender. CAScope uses a small wallet per pair of glasses instead:

1. Each pair of glasses gets its own W5 **buy wallet**. Its key is derived in the Worker from `BUY_WALLET_SECRET` plus the device id, and never reaches the phone, the glasses or the `.ehpk`.
2. `/wallet` → **Top up from Gram Wallet** opens a Mini App that connects Gram Wallet over **TON Connect** and sends one transfer. The link carries a random token, never the device id.
3. The glasses spend only what's in that wallet, with no phone in the loop. A $500/day limit applies on top.
4. `/withdraw` returns everything to the address that funded it, read from the chain (never from the page).

## Safety

- **Testnet only.** Each buy is a real, signed TON testnet transaction from the buy wallet, with the order (size, symbol, CA) in its comment. The swap path is built too (`EXECUTOR=stonfi`: GRAM → TesREED, a testnet jetton standing in for the card's token, through the STON.fi v2.1 testnet router), but that router has failed every transaction since at least Oct 3, 2026 (exit code 9, even on its own read-only methods), so the live build records the order on-chain instead of swapping.
- **Bounded spend:** the top-up, preset sizes, a daily limit, a hold gesture for flagged tokens, and `/withdraw` at any time.
- **Bot only, no AI on messages.** No user-account sessions (Telegram API Terms 2.3, 3.3). CA detection is regex plus checksum (Terms 1.5).
- **No secrets in the app.** The glasses app talks only to the Worker, which is whitelisted in `app.json`.

## Run it locally

Needs Node 22+ and Python 3 with Pillow (for screenshots).

```bash
npm install
npm test                                          # unit tests (shared/)
npm run typecheck                                 # worker types
printf 'DEV_MODE=1\nTG_WEBHOOK_SECRET=devsecret\n' > worker/.dev.vars
node scripts/new-testnet-wallet.mjs               # adds the buy-wallet seed to worker/.dev.vars
npm run dev:worker                                # http://127.0.0.1:8787
npm run e2e                                       # headless: pairing, wallet, card, buy gates, groups
npm run dev:app                                   # G2 app on :5173
npm run sim                                       # Even Hub simulator, automation on :9898
npm run e2e:sim                                   # drives the simulator, screenshots to shots/
```

`DEV_MODE=1` turns on `POST /dev/update`, which runs a fake Telegram update and returns the bot's replies, so the whole flow runs without a bot token. Without a buy-wallet seed, buys answer `DRY RUN`.

To fund a buy wallet, send `/wallet` to the bot (or read `wallet.address` in the app's `hello`), then use the top-up page with a testnet wallet or the faucet `@testgiver_ton_bot`. A buy order costs ~0.005 GRAM in fees; the offer amount (size × `DEMO_GRAM_PER_USD`) is sent to the buy wallet itself, so it stays there. With `EXECUTOR=stonfi` a buy swaps through the STON.fi testnet router instead (offer + ~0.31 GRAM gas), once that router works again. Set `TONCENTER_KEY` for real use: keyless toncenter allows ~1 request/s.

## Deploy

1. Create the bot with @BotFather.
2. `cd worker && npx wrangler secret put` for `TG_BOT_TOKEN`, `TG_WEBHOOK_SECRET`, `BUY_WALLET_SECRET` and `TONCENTER_KEY`. Set the `PUBLIC_URL` var to the worker URL so the top-up button opens as a Mini App.
3. `npx wrangler deploy`, then point the webhook at it: `https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://<worker>/tg/webhook&secret_token=<SECRET>`
4. Put the worker URL in `app/app.json` (network whitelist), then `cd app && VITE_HU_BACKEND=https://<worker> npx vite build && npx evenhub pack app.json dist`

## Layout

```
shared/   CA detection, token model, rug rules, buy gate, formatting, protocol (+ tests)
worker/   Cloudflare Worker: bot, Directory + DeviceHub Durable Objects, market data, TON buy wallet, top-up Mini App
app/      G2 app (Vite + Even Hub SDK): glasses pages, chart renderer, gestures, socket
scripts/  e2e-worker, e2e-sim, new-testnet-wallet, make-icon
docs/     submission text, demo script, API feature requests, open items
```

## Tested

- Unit: 23 tests (CA detection, rug rules, buy gate, formatting, and ape mode placement: no chart covered, standing on something, climbing the tallest candle, stamp clear of the monster).
- Worker e2e: 34 checks, including a real TON card (NOT) built in ~0.75 s from TonAPI + GeckoTerminal with no API keys, and the ape mode switch (glasses gesture, plus an undocumented `/ape` bot command as backup) surviving a reconnect.
- Simulator: every page and gesture, screenshots in `shots/`. Ape mode was also checked by eye on 8 live fresh TON pools (clean, sketchy and rug verdicts, with and without candles); `10_ape_climb.png` is one of them. `04c_aped.png` comes from a DRY RUN worker (`SHOT_ONLY=04c_aped`), because an unfunded wallet can't complete a buy.
- Live (Nov 25): deployed worker and the real @CAScopeBot. A forwarded NOT CA built a full card (price, 2.86M holders, 48 candles) and a double-tap buy settled on TON testnet: event `cd8747c9cf2af98c358ffb7d2a40452038a8b83d068d9ea956e72cb7585d8dd3`, comment `CAScope BUY $100 NOT …`, fee 0.00065 GRAM.
- **Not yet tested:** a settled swap (the STON.fi testnet router is down, see Safety), a real Gram Wallet top-up through TON Connect, and image timing on real G2 hardware (the docs say ~800 ms for a full screen; the card sends 2 of 4 tiles).

## Built during the hackathon

Built during the hackathon period (Nov 23–29), written from scratch. Before Nov 23 there was only the idea and a throwaway prototype used to research the APIs. Open-source libraries: `@evenrealities/even_hub_sdk`, `@ton/core`, `@ton/ton`, `@ton/crypto`, `@ston-fi/sdk`, `@tonconnect/ui`, Vite, Wrangler, Vitest.
