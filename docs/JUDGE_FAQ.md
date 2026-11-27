# Judge FAQ

Short, honest answers to the questions we expect.

**Is the buy a real swap?**
No. On testnet it's a signed order from the per-glasses W5 wallet, with the order (size, symbol, token address) in the transaction comment. The swap path through STON.fi is built (`EXECUTOR=stonfi`), but STON.fi's testnet router has failed every transaction since at least Oct 3, 2026 (exit code 9, even on its own read-only methods), so the live demo records the order on-chain instead.

**Where is the private key of the buy wallet?**
In the Cloudflare Worker: each pair of glasses gets its own W5 wallet, derived from a server secret plus the device id. It never reaches the phone, the glasses or the app package. Spend is bounded by what you put in, preset sizes, a $500/day cap and a deliberate hold for flagged tokens. `/withdraw` sends everything back to the wallet that funded it (or an address you name). The organizers confirmed a testnet wallet like this is fine under "do not hold user funds".

**What about mainnet?**
The goal is that custody stays with the user and the glasses get a capped allowance. W5 wallets support extensions, which can grant a limited spender. Gram Wallet runs `tg-wallet-v1`, which has no extensions today, so we fund a separate small wallet instead. Our first API feature request asks for exactly this: capped delegated spend over TON Connect.

**Why GRAM, and how does 2 GRAM buy $100?**
Toncoin was renamed GRAM in June 2026; the chain is still TON. On testnet we scale sizes down: $1 = 0.001 testnet GRAM (`DEMO_GRAM_PER_USD`), so a $100 order is 0.1 GRAM. The card shows it next to the balance: `bal 1.59 GRAM · $100=0.10`.

**/watch only works in groups you admin. Isn't that limiting?**
Bots can only read groups they've been added to; that's Telegram's rule, and we don't use user-account sessions. Private trading groups add the bot once and get zero-touch cards; channels you don't run take a one-tap forward; and solo users with no group can use `/track <wallet> [label]` to watch up to 3 TON mainnet wallets directly (polled every 60s on TonAPI for DEX buys & sells ≥5 TON, skipping noisy transfers and auto-flagging sells so you never double-tap buy into a dump). Channel admins and call groups are also the natural distribution partners.

**Doesn't top-10 holders flag every token with a DEX pool?**
No. Only wallets count: DEX pools, vaults and other contracts among the top 20 holders are skipped. Exchange hot wallets are wallets too, so a token held mostly on exchanges can still read high (NOT shows 47% against a 50% limit).

**Tap opens the chart and double-tap buys. Can a tap turn into an accidental buy?**
Double-tap only buys a token with no flags; flagged tokens need a hold of at least 0.7 s. Double-tap is also ignored for 1.5 s after a card opens or you come back from the full chart.

**How do I get past a card I don't want?**
Swipe past $250 to open the next queued card; the `+N` on the card shows how many are waiting.

**Was this built during the hackathon?**
Yes, during the hackathon period (Nov 23–29), written from scratch. Before Nov 23 there was only the idea and a throwaway prototype used to research the APIs.

**Business model?**
A small fee per order, shared with the call-group admins who add the bot.
