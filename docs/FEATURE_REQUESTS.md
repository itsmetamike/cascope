# API feature requests (up to 5)

1. **Gram Wallet / TON Connect: capped delegated spend.** One approval that lets an app send up to N GRAM or USDT per day from the user's wallet (for example a W5 extension exposed over TON Connect). Today every spend needs a phone confirmation, or a separate wallet like ours.
2. **Gram Wallet: testnet mode with an HTTP faucet.** Testing needs a Telegram faucet bot and a second wallet app. A testnet toggle plus a faucet API would make demos reproducible.
3. **Telegram Bot API: opt-in pattern subscription for followed channels.** Bots can't see channels unless they're an admin, so users forward calls by hand. A per-user opt-in that delivers only messages matching a pattern (like contract addresses) would let glanceable apps work without user-account sessions.
4. **Even Hub SDK: draw receipt for `updateImageRawData`.** `success` means "accepted", not "shown". An event when the glasses have drawn the image would let apps measure real latency.
5. **Even Hub SDK: background glance slot.** When the app isn't in the foreground it can't show anything. A one-line, opt-in OS-level glance would let alert apps surface a new card without the user reopening the app.
