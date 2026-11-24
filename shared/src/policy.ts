// Buy gate: every check that runs before any key is touched. Pure, so it is unit tested.
import { BUY_SIZES_USD } from './protocol'
import type { Card } from './protocol'

export interface DailySpend { day: string; usd: number }
export type Verdict = { ok: true; spend: DailySpend } | { ok: false; text: string }

export const utcDay = (now = Date.now()) => new Date(now).toISOString().slice(0, 10)

export function checkBuy(
  card: Card | undefined,
  req: { sizeUsd: number; confirmFlags: boolean },
  spent: DailySpend | undefined,
  capUsd: number,
  now = Date.now(),
): Verdict {
  if (!card) return { ok: false, text: 'card expired' }
  if (!(BUY_SIZES_USD as readonly number[]).includes(req.sizeUsd)) return { ok: false, text: 'bad size' }
  if (!card.facts.tradable) return { ok: false, text: `${card.facts.chain.toUpperCase()} is read-only` }
  if (card.flags.length > 0 && !req.confirmFlags) return { ok: false, text: 'flags: hold to confirm' }
  const day = utcDay(now)
  const usd = spent?.day === day ? spent.usd : 0
  if (usd + req.sizeUsd > capUsd) return { ok: false, text: `daily cap $${capUsd} reached` }
  return { ok: true, spend: { day, usd: usd + req.sizeUsd } }
}
