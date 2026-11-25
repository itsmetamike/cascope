# Demo video (max 3 min, 16:9)

## Look

- **Arcade monster-smash, green on black.** Black background, one phosphor green, the app's own 5x7 pixel font for titles, light scanlines, hard cuts, a short screen shake on every SMASH. The only character is CAScope's original pixel kaiju (no game assets).
- **The glasses.** A 3D G2-style frame on black, slow orbit, with the real app screens composited into the right lens, the way the waveguide shows them. Source: an official G2 render if Even Realities can share one; otherwise a solid open-source round frame restyled to the published G2 dimensions (49.5 × 36.7 mm lens, 19.5 mm bridge, 132.8 mm hinge to hinge). We call it "G2-style" unless it's official.
- **Real footage only for the phone:** Telegram, the Gram Wallet top-up, the testnet explorer. Every lens screen is a real capture from the Even Hub simulator (`shots/`, or `npm run e2e:sim`).
- Buys are signed TON testnet orders. Say "testnet order", never "swap".

## Shots

| t | Picture | Voice |
|---|---|---|
| 0:00 | Black. Pixel text types on: `CASCOPE`. The kaiju stomps in from the right, the DESTRUCTION meter fills, `INSERT CA` blinks. | (none, one arcade hit) |
| 0:06 | Phone: a Telegram call channel scrolling with contract addresses. | "Token calls hit Telegram all day. Checking one means phone out, paste into a bot, squint." |
| 0:14 | 3D glasses orbit in on black. The lens lights up: `CAScope · send this to the bot: /pair 526686`. | "CAScope puts the check on your Even G2." |
| 0:22 | Phone: `/wallet` → **Top up from Gram Wallet** → approve. Lens: `bal 2.00 GRAM`. | "Fund the glasses once from Gram Wallet. That's the most they can ever spend." |
| 0:34 | Phone: forward a call with the NOT address to @CAScopeBot. Lens: the NOT card, chart on the left, stats on the right. Green callouts point at the ▲ marker, holders and "no flags". | "Forward the call. A second later: chart, market cap, liquidity, holders, who controls supply, and where you saw it." |
| 0:50 | Lens: tap → full 48-candle chart, tap back. | "Tap for the full chart." |
| 0:58 | Lens: swipe to $100, double-tap → `BUY $100 NOT · testnet order`. Cut to the testnet explorer: the signed transaction with comment `CAScope BUY $100 NOT …`. | "Clean token: pick a size, double-tap. The order is signed on-chain. No phone." |
| 1:14 | Lens: a fresh launch card, `! 3: top10 100%, low liq…`. Double-tap → `flags: HOLD to buy`. Hold → the order goes through. | "Fresh launch: top ten hold everything, liquidity is thin. Double-tap is blocked. If you really want it, hold. Never by accident." |
| 1:34 | Black. Pixel text: `SECRET: SWIPE UP x3`. Lens: the same rug card, now with the kaiju climbing the giant candle, SMASH burst, cracks, `RUG?!` stamp, meter maxed. Screen shake. | "And for the degens: ape mode." |
| 1:46 | Lens: a clean card, the kaiju lounging on the candles near the price, `CLEAN` stamp. Double-tap → shades, `APED $100`. | "It reads the chart, finds a place to stand, and tells you what it thinks." |
| 2:00 | Phone: a group, `/watch`, someone posts a CA. Lens: the card arrives. | "Add it to a group you admin and every CA posted there reaches your glasses." |
| 2:14 | Phone: `/withdraw`. Explorer: the balance goes back to the funding wallet. | "Done for the day: withdraw sends the rest back to where it came from." |
| 2:24 | Green-on-black slide: Telegram → bot → Cloudflare → G2, and the buy wallet funded from Gram Wallet over TON Connect. Four lines: testnet only · bounded spend · no keys on the phone or glasses · no AI reading your messages. | "Testnet, bounded spend, no keys on the device, no AI reading your messages." |
| 2:48 | End card: the kaiju with shades on a candle. `CASCOPE · see the CA · check the rug · act with a gesture` · Gram Wallet + Messaging tracks. | "CAScope." |

## Assets to capture

- Simulator frames: `shots/01_pair`, `03_card_clean`, `03b_ape_on`, `04c_aped`, `05_full`, `06_card_fresh`/`07_flag_gate`/`08_hold_buy` (or a fresh rug with candles like `10_ape_climb`), `09_ape_off`.
- Phone screen recordings: a call channel, the forward, `/wallet` top-up, `/watch` in a group, `/withdraw`.
- Explorer: testnet.tonviewer.com for the buy wallet, showing a buy order and the withdraw.
- Voice-over, one take, plain.

Fallback with no 3D glasses: the same cut with the lens frames full-screen inside a thin green G2 lens outline.
