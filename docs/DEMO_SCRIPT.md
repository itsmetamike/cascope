# Demo video (target 2:35, 16:9)

**Pitch line:** Spot a token call in Telegram, rug-check it on your glasses, buy with a gesture.

## Look

- **Green on black, arcade terminal.** Black background, one phosphor green, the app's own 5x7 pixel font for titles, light scanlines, hard cuts. It should read as a serious glanceable trading HUD first.
- **The kaiju is saved for the reveal** (1:37) and the end card. That's where the monster-smash energy goes: SMASH, screen shake, DESTRUCTION meter. It stays out of the opening so it doesn't spoil the reveal or read as a meme in the first seconds.
- **The glasses:** one 2–3 s establishing orbit of a G2-style 3D frame (an official G2 render if Even Realities can share one; otherwise a solid open-source round frame restyled to the published G2 dimensions: 49.5 × 36.7 mm lens, 19.5 mm bridge, 132.8 mm hinge to hinge). Whenever numbers or charts are on screen, cut to a **large, flat, full-bleed lens view** so a judge on a laptop can read every stat.
- **Real captures only.** Every lens screen comes from the Even Hub simulator running against the live, funded testnet wallet (no DRY RUN, consistent balances and "seen" counts). Phone shots are real screen recordings.
- **Wording:** buys are "signed testnet orders", never "swaps". Say "token call" or "token address" out loud; keep "CA" for on-screen text.

## Shots

| t | Picture | Voice |
|---|---|---|
| 0:00 | Black. The kaiju stomps in, DESTRUCTION meter fills, then pixel type: `CASCOPE` · `spot it · rug-check it · buy it`. Scanlines. | (none) |
| 0:04 | 2–3 s orbit of the G2-style frame; the right lens glows green. | "This is CAScope, on Even G2." |
| 0:07 | Phone: a call group scrolling with token addresses. | "Token calls hit Telegram all day. Checking one means phone out, paste, squint." |
| 0:12 | Phone face down on a table. In the watched group (shown small, corner inset), someone posts a token address. One second later, full-bleed lens: the NOT card. Callouts on the ▲ first-seen marker, holders, top-10 share, "no flags". | "Add the bot to your trading group. When a call lands, it's already on your glasses: chart, liquidity, holders, who controls supply." |
| 0:30 | Lens: swipe to $100, double-tap → `BUY $100 NOT · testnet order`. Cut to Tonviewer: the signed transaction and its comment. On-screen note: `testnet sizing: $100 = 0.1 GRAM`. | "Clean token: double-tap. No phone. STON.fi's testnet router has been down since October, so the live demo signs the order on-chain as an intent: same wallet, same gesture, and the swap path is already built." |
| 0:45 | Phone: `/wallet` → **Top up** → TON Connect approve in Tonkeeper (testnet). Lens: balance updates. | "How did the glasses sign with no phone step? You fund a small wallet once from Gram Wallet over TON Connect. On testnet that's Tonkeeper; on mainnet it's Gram Wallet, same flow. It can never spend more than you put in, and there's a daily cap." |
| 1:00 | Lens: three calls arrive in a burst; the card shows `+2`. Swipe past $250 → next card. | "Calls come in bursts. They queue, one card at a time, so your view never floods." |
| 1:10 | Lens (ape mode off): fresh launch `$EURC`, `! 4: mint ON, dev 44%, low liq`. Double-tap → `flags: HOLD to buy`. Hold → order. | "A fresh launch with a copied ticker, mint still on, a dev holding 44%. Double-tap is blocked. If you really want it, hold. Never by accident." |
| 1:28 | Lens: tap → full 48-candle chart with its header line, tap back. | "Tap for the full chart." |
| 1:32 | Phone: forward a call from a channel to @CAScopeBot. | "Channels you don't run: just forward the call." |
| 1:37 | Black. Pixel text: `SECRET: SWIPE UP ×3`. Lens: the same EURC card with the kaiju climbing the giant candle, SMASH, cracks, `RUG?!`, meter maxed. Screen shake. | "And for the degens: ape mode." |
| 1:45 | Lens: clean NOT, the kaiju lounging on the candles, `CLEAN`. Double-tap → shades, `APED $100`. | "It reads the chart, finds somewhere to stand, and tells you what it thinks." |
| 1:53 | Diagram, green on black: Telegram bot → Cloudflare Worker (one Durable Object per pair of glasses) → TonAPI + CoinGecko on-chain data → G2; W5 buy wallet on TON testnet, funded over TON Connect. | "Under the hood: a Telegram bot, a Cloudflare Worker with one Durable Object per pair of glasses, live TonAPI and CoinGecko data, and a W5 wallet per device." |
| 2:05 | One line on screen: Revenue: a small fee per order, shared with the call-group admins who add the bot. | "Revenue: a small fee per order, shared with the group admins who add the bot." |
| 2:13 | Four lines: testnet only · bounded spend + daily cap · withdraw back to the funder · no AI reading your messages. | "Testnet only, bounded spend, and no AI reading your messages." |
| 2:21 | Phone: `/withdraw`. Tonviewer: funds return to the funding wallet. | "Done: withdraw sends the rest back." |
| 2:27 | End card: the kaiju in shades on a candle. `CASCOPE · spot it · rug-check it · buy it` · Gram Wallet + Messaging tracks. | "CAScope." |

## Assets to capture (all against the live, funded wallet)

- Lens: NOT card (ape off), NOT after a buy, burst queue with `+2`, EURC-style fresh launch (ape off: card, flag gate, hold), full chart, ape on: rug climb, clean lounge, APED.
- Phone: call group with `/watch`, a burst of posts, a channel forward, `/wallet` top-up in Tonkeeper testnet, `/withdraw`.
- Tonviewer (testnet): the buy order, the top-up, the withdraw.
- Voice-over, one take, plain.

Fallback with no 3D glasses: the same cut with full-bleed lens frames inside a thin green lens outline.
