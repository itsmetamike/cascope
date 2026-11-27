# CAScope privacy policy

CAScope (@CAScopeBot) is a hackathon project that runs on TON testnet. It has no accounts, no ads and no analytics.

## What the bot reads

- Messages you send it in a direct chat, and messages in groups where a group admin has sent `/watch`.
- From each message it keeps only token addresses (found by pattern matching plus a checksum) and the name of the chat or channel they came from. Message text is not stored or logged, and no AI reads your messages.

## What it stores

- Your Telegram user ID, linked to the glasses you paired with `/pair`.
- The IDs of groups you set to `/watch`.
- Cards for the tokens it found: the token address, public market data, where the token was seen and when.
- Wallet addresses you `/track`, with the labels you gave them.
- Your daily testnet spend, so the $500/day cap works.

All of this lives in Cloudflare Workers storage. It is never sold or shared.

## Wallets

Each pair of glasses gets its own TON testnet wallet. Its key is derived on the server and never sent to your phone or glasses. Only public on-chain data is read for the wallets you `/track`. `/withdraw` sends the testnet balance back to whoever funded it.

## Deleting your data

Send `/untrack all` to stop tracking wallets. The hosted bot is a hackathon demo and will be taken down after judging, together with everything it stored. For anything else, open an issue at https://github.com/itsmetamike/cascope/issues.
