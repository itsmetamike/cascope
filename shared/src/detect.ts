// Finds contract addresses (CAs) in Telegram message text.
// Deterministic only: regex plus TON checksum validation. No model ever reads message
// content (Telegram API Terms 1.5).
import { Address } from '@ton/core'

export type Chain = 'ton' | 'sol' | 'evm'
export interface FoundCA { chain: Chain; address: string; raw: string }

const TON_FRIENDLY = /(?<![A-Za-z0-9_+/-])[EUk0]Q[A-Za-z0-9_\-+/]{46}(?![A-Za-z0-9_+/-])/g
const TON_RAW = /\b-?[01]:[0-9a-fA-F]{64}\b/g
const EVM = /\b0x[0-9a-fA-F]{40}\b/g
const BASE58 = /\b[1-9A-HJ-NP-Za-km-z]{32,44}\b/g

/** Canonical mainnet bounceable form, or null when the checksum fails. */
export function canonicalTon(s: string): string | null {
  try {
    return Address.parse(s).toString({ urlSafe: true, bounceable: true, testOnly: false })
  } catch {
    return null
  }
}

// Long base58 runs are common in ordinary text (hashes, ids). Requiring a digit plus both
// letter cases removes nearly all false positives while keeping real Solana mints.
const looksLikeSolana = (s: string) => /\d/.test(s) && /[a-z]/.test(s) && /[A-Z]/.test(s)

export function findCAs(text: string, limit = Infinity): FoundCA[] {
  if (!text) return []
  const found = new Map<string, FoundCA>()
  const add = (chain: Chain, address: string, raw: string) => {
    const key = `${chain}:${address}`
    if (!found.has(key) && found.size < limit) found.set(key, { chain, address, raw })
  }

  for (const re of [TON_FRIENDLY, TON_RAW]) {
    for (const [raw] of text.matchAll(re)) {
      const addr = canonicalTon(raw)
      if (addr) add('ton', addr, raw)
    }
  }
  for (const [raw] of text.matchAll(EVM)) add('evm', raw.toLowerCase(), raw)

  // Blank out TON and EVM hits first so their characters can never be read as base58.
  const remaining = [TON_FRIENDLY, TON_RAW, EVM].reduce((t, re) => t.replace(re, ' '), text)
  for (const [raw] of remaining.matchAll(BASE58)) if (looksLikeSolana(raw)) add('sol', raw, raw)

  return [...found.values()]
}
