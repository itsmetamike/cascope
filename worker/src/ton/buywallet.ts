// Per-device buy wallets (TON testnet).
//
// Gram Wallet runs tg-wallet-v1, which has no extensions, so it can't grant a capped spender.
// Each pair of glasses therefore gets its own W5 wallet. The user funds it from Gram Wallet over
// TON Connect, and that top-up is the most the glasses can ever spend. Keys are derived here
// from BUY_WALLET_SECRET + device id; they never reach the phone, the glasses or the .ehpk.
import { keyPairFromSeed, sha256, type KeyPair } from '@ton/crypto'
import { WalletContractV5R1, internal, external, toNano, Address, SendMode, beginCell, storeMessage, type MessageRelaxed } from '@ton/ton'
import { fmtGram, shortAddr } from '@hu/shared'
import { balance, seqno, sendBoc, lastFunder, nanoToGram, type ToncenterEnv } from './toncenter'
import { swapParams } from './stonfi'

export interface BuyWalletEnv extends ToncenterEnv {
  BUY_WALLET_SECRET?: string
  TON_MNEMONIC?: string
  DEMO_GRAM_PER_USD?: string
  EXECUTOR?: string
}
export interface BuyWalletKey { key: KeyPair; contract: WalletContractV5R1; address: string }
export interface TxResult { ok: boolean; text: string; tx?: string }

const GAS_RESERVE = toNano('0.02')
const SWAP_GAS = toNano('0.31') // router forward gas seen on testnet: value = offer + 0.31..0.33

export async function buyWallet(env: BuyWalletEnv, deviceId: string): Promise<BuyWalletKey | null> {
  const secret = (env.BUY_WALLET_SECRET ?? env.TON_MNEMONIC)?.trim()
  if (!secret) return null
  const key = keyPairFromSeed(await sha256(`cascope:buy-wallet:v1:${secret}:${deviceId}`))
  const contract = WalletContractV5R1.create({ workchain: 0, publicKey: key.publicKey })
  // non-bounceable: safe to fund before the contract is deployed
  return { key, contract, address: contract.address.toString({ testOnly: true, bounceable: false }) }
}

async function send(env: BuyWalletEnv, w: BuyWalletKey, msg: MessageRelaxed, mode: SendMode): Promise<number> {
  const n = await seqno(env, w.address)
  const body = w.contract.createTransfer({ seqno: n, secretKey: w.key.secretKey, sendMode: mode, messages: [msg] })
  const ext = external({ to: w.contract.address, init: n === 0 ? w.contract.init : undefined, body })
  await sendBoc(env, beginCell().store(storeMessage(ext)).endCell().toBoc().toString('base64'))
  return n
}

const low = (have: bigint, need: bigint) =>
  `low: ${fmtGram(nanoToGram(have))} of ${fmtGram(nanoToGram(need))} GRAM\n/wallet in bot to top up`

export async function buy(env: BuyWalletEnv, w: BuyWalletKey | null, order: { symbol: string; address: string; sizeUsd: number }): Promise<TxResult> {
  if (!w) return { ok: true, text: `DRY RUN · BUY $${order.sizeUsd} ${order.symbol} (no buy wallet secret)` }
  const offer = toNano((order.sizeUsd * Number(env.DEMO_GRAM_PER_USD ?? '0.001')).toFixed(9))
  const swap = (env.EXECUTOR ?? 'stonfi') === 'stonfi'

  // One balance call first: building a swap costs several rate-limited calls, so an unfunded
  // wallet should answer fast.
  const have = await balance(env, w.address)
  const roughNeed = offer + (swap ? SWAP_GAS : 0n) + GAS_RESERVE
  if (have < roughNeed) return { ok: false, text: low(have, roughNeed) }

  let msg: MessageRelaxed
  if (swap) {
    const p = await swapParams(env, w.address, offer)
    msg = internal({ to: p.to, value: p.value, body: p.body ?? undefined, bounce: true })
  } else {
    msg = internal({ to: w.contract.address, value: offer, bounce: false, body: `CAScope BUY $${order.sizeUsd} ${order.symbol} ${order.address}` })
  }
  const need = (msg.info.type === 'internal' ? msg.info.value.coins : offer) + GAS_RESERVE
  if (have < need) return { ok: false, text: low(have, need) }

  const n = await send(env, w, msg, SendMode.PAY_GAS_SEPARATELY | SendMode.IGNORE_ERRORS)
  const what = swap ? `swap → TesREED (stand-in for ${order.symbol}) · testnet sent` : `BUY $${order.sizeUsd} ${order.symbol} · testnet order`
  return { ok: true, text: `${what} · #${n}`, tx: `${w.address}#${n}` }
}

/** Sends everything back: to `to`, else to whoever funded the wallet (read from the chain). */
export async function withdrawAll(env: BuyWalletEnv, w: BuyWalletKey | null, to?: string): Promise<TxResult> {
  if (!w) return { ok: false, text: 'no buy wallet secret set' }
  let dest: Address
  try {
    dest = Address.parse(to ?? (await lastFunder(env, w.address)) ?? '')
  } catch {
    return { ok: false, text: to ? 'that is not a valid TON address' : 'no funder found on chain; send /withdraw <address>' }
  }
  const have = await balance(env, w.address)
  if (have <= GAS_RESERVE) return { ok: false, text: `nothing to withdraw (${nanoToGram(have).toFixed(3)} GRAM)` }
  const n = await send(env, w, internal({ to: dest, value: 0n, bounce: false, body: 'CAScope withdraw' }), SendMode.CARRY_ALL_REMAINING_BALANCE | SendMode.IGNORE_ERRORS)
  const destText = shortAddr(dest.toString({ testOnly: true, bounceable: false }))
  return { ok: true, text: `withdrawing ${fmtGram(nanoToGram(have))} GRAM → ${destText} · #${n}`, tx: `${w.address}#${n}` }
}

export { balance, lastFunder, nanoToGram }
