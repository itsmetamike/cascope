// Creates the testnet seed used for per-device buy wallets, in worker/.dev.vars (gitignored).
// Never prints the mnemonic and never replaces an existing one.
// Usage: node scripts/new-testnet-wallet.mjs
import { mnemonicNew, mnemonicToPrivateKey } from '@ton/crypto'
import { WalletContractV5R1 } from '@ton/ton'
import { existsSync, readFileSync, appendFileSync } from 'node:fs'

const file = new URL('../worker/.dev.vars', import.meta.url)
const vars = existsSync(file) ? readFileSync(file, 'utf8') : ''
const existing = vars.match(/^TON_MNEMONIC="?([^"\n]+)"?/m)

let words
if (existing) {
  words = existing[1].trim().split(/\s+/)
  console.log('TON_MNEMONIC already in worker/.dev.vars, reusing it')
} else {
  words = await mnemonicNew(24)
  const sep = vars === '' || vars.endsWith('\n') ? '' : '\n'
  appendFileSync(file, `${sep}TON_MNEMONIC="${words.join(' ')}"\n`)
  console.log('added TON_MNEMONIC to worker/.dev.vars')
}
const { publicKey } = await mnemonicToPrivateKey(words)
const w = WalletContractV5R1.create({ workchain: 0, publicKey })
console.log('seed wallet (testnet):', w.address.toString({ testOnly: true, bounceable: false }))
console.log('each pair of glasses derives its own buy wallet from this seed: send /wallet in the bot to see it')
