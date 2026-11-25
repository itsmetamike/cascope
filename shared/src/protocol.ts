// WebSocket messages between a pair of glasses (app/) and its DeviceHub (worker/).
import type { TokenFacts } from './token'
import type { Flag } from './rules'

export interface Sighting { chatTitle: string; at: number }

export interface Card {
  id: string            // `${chain}:${address}`
  facts: TokenFacts
  flags: Flag[]
  sightings: Sighting[] // every time this CA reached the glasses, oldest first
  firstSeenAt: number
}

export const BUY_SIZES_USD = [25, 100, 250] as const
export type BuySize = (typeof BUY_SIZES_USD)[number]

/** Per-device buy wallet. Funded from Gram Wallet; its balance is the most the glasses can spend. */
export interface BuyWallet { address: string; balance: number | null; funder: string | null }

export type ServerMsg =
  | { type: 'hello'; paired: boolean; pairCode?: string; tgUser?: string; wallet?: BuyWallet; ape: boolean; gramPerUsd?: number }
  | { type: 'settings'; ape: boolean } // ape mode: the monster on the card; off by default, hidden gesture or /ape toggles
  | { type: 'paired'; tgUser: string }
  | { type: 'wallet'; wallet: BuyWallet }
  | { type: 'card'; card: Card }
  | { type: 'buy_result'; cardId: string; ok: boolean; text: string; tx?: string }
  | { type: 'pong' }

export type ClientMsg =
  | { type: 'buy'; cardId: string; sizeUsd: BuySize; confirmFlags: boolean }
  | { type: 'dismiss'; cardId: string }
  | { type: 'set_ape'; ape: boolean } // the hidden gesture: three swipes up past $25
  | { type: 'ping' }
