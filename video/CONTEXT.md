# CAScope demo video: context pack

**Ask:** improve this hackathon demo video. Make it land harder with judges in the first 20 seconds, and make the motion, typography, sound and pacing feel finished. The video is code: one HTML page with a frame-accurate timeline, rendered frame by frame to MP4. Send back an edited `video.html` (plus any new assets), or a numbered list of concrete changes with timestamps.

**Deadline:** the submission closes Sunday Nov 29, 11:59 am Pacific. Keep it to changes that can ship by Saturday night.

---

## The project in one paragraph

CAScope is an Even G2 smart-glasses app for TON token calls. Someone posts a token address (a "CA") in a Telegram group the bot watches. About a second later the glasses show a card with a 24-candle chart, price, market cap, liquidity, holders, top-10 holder share, mint state, rug flags, and where the call was seen. Gestures: swipe changes the size ($25/$100/$250), double-tap buys (only when there are no flags), hold for at least 0.7 s buys past the flags on purpose, tap opens the full chart. Buys are **signed orders on TON testnet** from a small per-glasses wallet, which the user funds once from Gram Wallet over TON Connect. `/withdraw` sends the rest back. There's also a hidden "ape mode": a pixel kaiju lives on the chart and reacts to the verdict (it smashes the biggest candle on a rug).

**Hackathon:** Even Realities × TVM Ventures, Track 2 (Crypto & DeFi, Gram Wallet) plus Track 1 (Messaging). **Judging weights:** usefulness at a glance 30, read + write 25, technical 20, UX 15, business + safety 10.

## Hard rules for the video (please keep)

1. **Glasses frames are real.** Every lens image in `assets/lens/` was captured from the Even Hub simulator, running the real app against the live backend, with real market data and real testnet transactions. Don't redraw, retouch or fake lens content. Cropping, scaling, highlighting and zooming are fine.
2. **Telegram scenes are a re-creation, and the video says so.** They use the bot's real reply texts. The corner line "Telegram scenes re-created from the bot's real replies · glasses frames and transactions are real" must stay readable while chat panels are on screen. The chat panels are deliberately our own design: **don't copy Telegram's UI, logo or wallpaper.**
3. **Wording:** buys are "signed testnet orders", never "swaps". Say "token call" or "token address" in captions; "CA" is fine in on-screen chat text. Testnet only, no real money.
4. **Real IDs and numbers stay as they are:** addresses, amounts, order comments, the withdraw amount (1.0563 GRAM), and the on-card stats.
5. **Look:** green on black, the G2's own green (#00ff00), arcade-terminal feel, pixel titles made from the app's 5×7 font, scanlines. 1920×1080, 30 fps.

## Files

| File | What it is |
|---|---|
| `video.html` | The whole video. One page, no build step. `window.seek(t)` draws the frame at t seconds; nothing animates on its own, so any frame is reproducible. |
| `render.mjs` | Renders it with Playwright: `node render.mjs stills 12,40.5` writes review PNGs; `node render.mjs video` writes `out/cascope.mp4`. It uses Brave at `/usr/bin/brave-browser` on Linux; on a Mac, change `executablePath` to `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`. Needs `npm i playwright-core@1.48.2` and ffmpeg. |
| `cascope_v1.mp4` | The current render (2:36). |
| `stills_sheet.png` | Contact sheet of one frame per scene. |
| `assets/lens/*.png` | The 20 real lens captures (1152×576, green on black). The list is below. |
| `assets/fonts/jbmono.woff2` | JetBrains Mono (body and captions). |
| `DEMO_SCRIPT.md` | The original shot list and voice-over plan this cut was built from. |
| `JUDGE_FAQ.md` | Answers to the questions judges are likely to ask, and the design rationale behind them. |
| `capture-live.mjs` | How the lens frames were captured, for reference. It reads secrets from the Mac's config and won't run elsewhere. |

### How `video.html` is built

- `scene(start, duration, build)`: `build(root)` creates the DOM once and returns `update(localTime)`. Scenes switch on and off by time, with 0.18 s fades.
- `cap(a, b, html)` sets captions; `note(a, b, text)` sets the corner line; `shakes.push([t, dur, amp])` adds screen shake; `flashes.push([t, strength])` adds a green flash.
- **Components:**
  - `phone(...)`: chat panel. `.msg(t, side, html, {who, tag, fwd, btn})` adds a message; `.type(a, b, text)` types into the input.
  - `lens(...)`: lens frame. `.show(t, shotName)` switches the shot; `.hl(a, b, x, y, w, h, label)` adds a highlight box, in lens-image pixels.
  - `chip(...)`: gesture chip. `.span(a, b)` shows it; `.hold(a, b)` shows it with a progress bar.
  - `tapAt(...)`: tap ripple.
  - `proof(...)`: on-chain proof panel.
- `pixelText(str, scale)` draws the app's 5×7 font (missing letters were added to match). `kaiju(mood, cell)` draws the app's real sprite (`clean`, `sketchy`, `rug`, `aped`).

## Timeline (v1, 156.5 s)

| t (s) | Scene | Lens shots used |
|---|---|---|
| 0–6 | Title: CASCOPE in pixels, letter by letter with a stomp per letter; the kaiju walks in; tagline "spot it · rug-check it · buy it" | n/a |
| 6–11 | Line drawing of the glasses; the right lens lights up with a mini card | 01 |
| 11–18 | Problem: a busy "TON Degens" group full of token calls | n/a |
| 18–33 | Watched group (AlphaChat): `/watch` and the bot's confirmation, a NOT call typed and sent, the card lands on the lens, four highlights in turn | 00 → 01 |
| 33–45 | Double-tap buys, then the proof panel (order comment, testnet sizing) | 01 → 02 → 03 |
| 45–60 | Fund once: `/wallet` → bot reply with button → our top-up page → connect → confirm sheet (Tonkeeper, testnet) → "funded ✓" → the lens shows 1.00 GRAM | 00 |
| 60–70 | Burst: three calls arrive, the card shows "+3 waiting", swipe to the next | 04 → 06 → 07 → 08 |
| 70–86 | Flag gate: fresh launch $GTA6 (9 days old, $893 liquidity, 2 flags); double-tap blocked; a hold buys $25 | 09 → 10 → 11 → 12 |
| 86–92 | Tap for the full 48-candle chart | 04 → 05 |
| 92–99 | A call forwarded from the channel "TON Whale Calls" to the bot; bot replies "→ glasses: STON · 1 flags" | 17 → 18 |
| 99–114 | Ape mode reveal: "SECRET: SWIPE UP ×3", then the kaiju smashes a real 3-flag launch (RUG?!), then a clean NOT and a buy (APED $100) | 13r → 14r → 15 → 16 → 17 |
| 114–126 | Architecture diagram drawn box by box | n/a |
| 126–133 | Business: "a small fee per order, shared with the call-group admins who add the bot" | n/a |
| 133–141 | Safety: five lines | n/a |
| 141–148.5 | `/withdraw` → bot reply → proof panel (1.0563 GRAM back to the funder) → the lens shows bal 0.00 | 17 → 19 |
| 148.5–156.5 | End card: the kaiju in shades, CASCOPE, tagline, @CAScopeBot, tracks | n/a |

### Lens shots (`assets/lens/`)

- **00_home:** paired, bal 1.00 GRAM
- **01_not_card:** clean NOT, "seen 1x · AlphaChat"
- **02_not_buying:** "buying $100 $NOT…"
- **03_not_bought:** "BUY $100 NOT · testnet order · #0"
- **04_not_after:** the card again after the result clears
- **05_full:** full chart with its header
- **06_burst_plus:** USDT card, flagged, "+3"
- **07_burst_at250:** $250 selected
- **08_burst_next:** next card in the queue
- **09_burst_next2:** DOGS
- **10_flag_card:** GTA6
- **11_flag_gate:** "flags: HOLD to buy"
- **12_flag_hold_bought:** "BUY $25 GTA6 · testnet order · #2"
- **13_ape_flag / 14_ape_flag_settled:** GTA6 with ape mode on, after the buy (APED $25). Unused.
- **13r_ape_rug / 14r_ape_rug_settled:** $USERNAME, 3 flags, kaiju smashing, RUG?!
- **15_ape_not_clean:** CLEAN stamp, kaiju lounging
- **16_ape_aped:** shades, APED $100, "#3"
- **17_ape_aped_settled:** the same, settled
- **18_forward_card:** STON, "seen 2x · TON Whale Calls"
- **19_after_withdraw:** bal 0.00 GRAM

### Real on-chain facts (TON testnet)

- **Glasses buy wallet:** `0QBPIQ406AlJeQsv9Sua0h4E-gIqC6oshVjSAJZLTDK7ZFpn`
- **Orders, with the order in the comment:**
  - `CAScope BUY $100 NOT …` (#0, event 1dc0805d…)
  - `$25 STON` (#1)
  - `$25 GTA6` (#2)
  - `$100 NOT` (#3)
- **Top-up:** 1 GRAM from the user's Tonkeeper testnet wallet (event f42f4b65…)
- **Withdraw:** `CAScope withdraw`, 1.0563 GRAM back to that wallet (event b64da4d5…)
- **Testnet sizing:** $1 = 0.001 testnet GRAM, so $100 = 0.1 GRAM

## Known weaknesses: where help is most wanted

1. **No audio.** There's no voice-over, music or sound effects. A voice-over script exists in `DEMO_SCRIPT.md`, and the captions follow it. Ideas welcome: a chiptune bed, blips on card arrival, a crunch on the SMASH.
2. **The first 20 seconds.** The title, glasses and problem scenes are slow. Judges should see a card land on the glasses sooner.
3. **Length is 2:36.** Could it hit harder at about 2:00? What would you cut or merge? (Candidates: the glasses line drawing, the full-chart scene, the business card.)
4. **Lens shots are static between swaps.** Gentle zooms toward the highlighted area, or a small push-in when a card lands, might help.
5. **Chat panels look plain.** They could be more alive (typing indicator, timestamps, read ticks) while staying our own design.
6. **Diagram and safety scenes** are text-heavy.
7. **The ape reveal** could be louder: bigger shake, a DESTRUCTION meter animation, a freeze frame on SMASH.
8. **Captions** are long. Shorter lines that read in 2 seconds would be better.

Please don't change rules 1 to 5 above.
