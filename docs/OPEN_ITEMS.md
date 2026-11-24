# Open items (need Stu)

| # | Item | What's needed |
|---|---|---|
| 1 | Bot | @BotFather → create bot (the title can't contain "Telegram") → `npx wrangler secret put TG_BOT_TOKEN` |
| 2 | Cloudflare login | `! npx wrangler login`, then deploy (README → Deploy) |
| 3 | Fund a buy wallet | send `/wallet` to the deployed bot, top up from a testnet wallet or `@testgiver_ton_bot` (≥ 5 GRAM). The first funded buy proves a STON.fi swap settles |
| 4 | toncenter key | free key from `@tonapibot` → `wrangler secret put TONCENTER_KEY` (keyless = ~1 req/s, so buys take 7–20 s) |
| 5 | Ask organizers | "Track 2 project: CAs arrive via our own Telegram bot, the user tops up a per-glasses buy wallet from Gram Wallet via TON Connect, and the glasses spend from it on TON testnet through STON.fi. Does that count as the Gram Wallet integration? Is testnet acceptable? Does the per-device testnet wallet count as holding user funds?" |
| 6 | Real Gram Wallet top-up | after deploy: `/wallet` → Top up, connect Gram Wallet (or Tonkeeper on testnet), send, and confirm the glasses balance updates within ~1 min |
| 7 | Package id | `com.brutuslabs.headsup`, name "Heads Up": confirm |
| 8 | Hardware timing | measure card (2 tiles) and full chart (4 tiles) on a real G2 |
| 9 | Demo video | `docs/DEMO_SCRIPT.md` |
| 10 | Public repo + submit | after sign-off: create the GitHub repo, push, fill `docs/SUBMISSION.md` links, submit by **Nov 29 23:59 Dubai** |
