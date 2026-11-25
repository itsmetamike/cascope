# Open items (need Stu)

| # | Item | What's needed |
|---|---|---|
| 1 | Bot | @BotFather → create bot (the title can't contain "Telegram") → `npx wrangler secret put TG_BOT_TOKEN` |
| 2 | Cloudflare login | `! npx wrangler login`, then deploy (README → Deploy) |
| 3 | Fund a buy wallet | send `/wallet` to the deployed bot, top up from a testnet wallet or `@testgiver_ton_bot` (≥ 5 GRAM). Done 11-25 (2 GRAM). The STON.fi testnet router is dead (every tx exit 9 since Oct 3), so buys are signed on-chain orders (`EXECUTOR=transfer`) |
| 4 | toncenter key | free key from `@tonapibot` → `wrangler secret put TONCENTER_KEY` (keyless = ~1 req/s, so buys take 7–20 s) |
| 5 | ~~Ask organizers~~ | Answered on the DoraHacks Q&A (danel): testnet with no real money is fine under "do not hold user funds"; TON testnet via TON Connect is right; a bot or Mini App on top of Gram Wallet is fine in Track 2; Track 1 as a second track is allowed. Fewer phone steps score better. |
| 6 | Real Gram Wallet top-up | after deploy: `/wallet` → Top up, connect Gram Wallet (or Tonkeeper on testnet), send, and confirm the glasses balance updates within ~1 min |
| 7 | Package id | `com.brutuslabs.cascope`, name "CAScope": confirm |
| 8 | Hardware timing | measure card (2 tiles) and full chart (4 tiles) on a real G2 |
| 9 | Demo video | `docs/DEMO_SCRIPT.md` |
| 10 | Public repo + submit | after sign-off: create the GitHub repo, push, fill `docs/SUBMISSION.md` links, submit by **Nov 29 23:59 Dubai** |
