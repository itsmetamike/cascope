# DoraHacks submission text

**Name:** CAScope

**Tracks:** Gram Wallet (TON), plus Messaging & News (Telegram bot). Also entered for Best Telegram.

**One line:** See a contract address in Telegram, check it on your glasses, buy with a gesture.

**Problem:** Token calls arrive in Telegram all day. Checking one means taking the phone out, pasting into a bot and reading a wall of numbers, so most calls die in that gap, and the rushed ones are often rugs.

**Who it's for:** People in TON trading groups and call channels who already forward CAs to bots.

**How it works:** Forward or paste a CA to the CAScope bot, or add it to a group you admin. A second later your G2 shows a card: a candle chart marking when the token first reached you, plus price, market cap, liquidity, holders, top-10 share, mint state and rug flags. Swipe to pick $25, $100 or $250, and double-tap to buy. Flagged tokens need a deliberate hold. Buys are real STON.fi swaps on TON testnet, paid from a small per-glasses wallet that you fund once from Gram Wallet through TON Connect, so the glasses can never spend more than you sent, and no buy needs a phone confirmation. `/withdraw` returns the rest.

**Safety:** testnet only, bounded spend (top-up, preset sizes, daily limit, hold for flags), bot only with no AI on messages, and no keys on the phone or glasses.

**Repo:** <add after sign-off>
**Video:** <add after recording>
