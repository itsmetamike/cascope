# DoraHacks submission text

**Name:** CAScope

**Tracks:** Gram Wallet (TON), plus Messaging & News (Telegram bot). Also entered for Best Telegram.

**One line:** Spot a token call in Telegram, rug-check it on your glasses, buy with a gesture.

**Problem:** Token calls arrive in Telegram all day. Checking one means taking the phone out, pasting into a bot and reading a wall of numbers, so most calls die in that gap, and the rushed ones are often rugs.

**Who it's for:** Solo TON traders tracking smart wallets and members of TON trading groups or call channels who want to glance, rug-check and act without pulling out their phone.

**How it works:** Three hands-free feeds: add `@CAScopeBot` to a group you admin (`/watch`), forward or paste a CA in DM, or track up to 3 TON mainnet wallets solo (`/track <wallet> [label]`, watching DEX buys & sells ≥5 TON while skipping noisy transfers and auto-flagging sells). A second later your G2 shows a card: a candle chart marking when the token first reached you, plus price, market cap, liquidity, holders, top-10 share, mint state and rug flags. Swipe to pick $25, $100 or $250, and double-tap to buy. Flagged tokens (including tracked-wallet sells) need a deliberate hold. Each buy is a signed TON testnet order, paid from a small per-glasses wallet that you fund once from Gram Wallet through a Telegram Mini App over TON Connect, so the glasses can never spend more than you sent, and no buy needs a phone confirmation. `/withdraw` returns the rest.

**Safety:** testnet only, bounded spend (top-up, preset sizes, daily limit, hold for flags), bot only with no AI on messages, and no keys on the phone or glasses.

**Repo:** https://github.com/itsmetamike/cascope
**Video:** <add after recording>
