// What the glasses say. Lines stay under ~34 characters to fit the 278 px text column.
import { fmtUsd, fmtAge, fmtCount, fmtGram, flagLine } from '@hu/shared/format'
import { BUY_SIZES_USD, type BuyWallet, type Card } from '@hu/shared/protocol'

export const balanceLine = (w: BuyWallet | null) => (w ? `bal ${fmtGram(w.balance)} GRAM` : '')

export const pairCodeText = (code: string) => `Heads Up\n\nsend this to the bot:\n/pair ${code}`

export function pairedText(tgUser: string, w: BuyWallet | null) {
  const bal = balanceLine(w)
  return `Heads Up\n\npaired: ${tgUser}\n${bal ? `${bal} · /wallet to top up\n` : ''}forward a CA to the bot`
}

export function statsText(c: Card): string {
  const f = c.facts
  const pct = (v: number | null) => (v === null ? '?' : `${Math.round(v)}%`)
  const mint = f.mintable === null ? '?' : f.mintable ? 'ON' : 'off'
  const last = c.sightings[c.sightings.length - 1]
  return [
    `$${f.symbol} · ${f.chain.toUpperCase()} · ${fmtAge(f.pairCreatedAt)}`,
    `$${fmtUsd(f.priceUsd)}  mcap ${fmtUsd(f.mcapUsd)}`,
    `liq $${fmtUsd(f.liquidityUsd)}  hold ${fmtCount(f.holders)}`,
    `top10 ${pct(f.top10Pct)}  mint ${mint}`,
    flagLine(c.flags.map(x => x.label)),
    `seen ${c.sightings.length}x · ${last?.chatTitle ?? ''}`.slice(0, 34),
  ].join('\n')
}

export function actionText(c: Card, o: { selected: number; result: string; queued: number; wallet: BuyWallet | null }): string {
  if (o.result) return o.result
  if (!c.facts.tradable) return `read-only (${c.facts.chain.toUpperCase()})\ntap = chart`
  const sizes = BUY_SIZES_USD.map((s, i) => (i === o.selected ? `[$${s}]` : ` $${s} `)).join(' ')
  const how = c.flags.length ? 'HOLD to buy (flags)' : 'double-tap to buy'
  const more = o.queued ? `  +${o.queued}` : ''
  const bal = balanceLine(o.wallet)
  return `${sizes}\n${how}${more}${bal ? `\n${bal}` : ''}`
}
