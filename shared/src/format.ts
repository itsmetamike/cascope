// Short strings for a 576x288 mono display. Every helper returns "?" for unknown values.

const SUFFIXES: Array<[number, string]> = [[1e9, 'B'], [1e6, 'M'], [1e3, 'K']]

export function fmtUsd(n: number | null): string {
  if (n === null || !Number.isFinite(n)) return '?'
  const abs = Math.abs(n)
  for (const [unit, s] of SUFFIXES) {
    if (abs >= unit) return (n / unit).toFixed(abs >= unit * 10 ? 0 : 1) + s
  }
  if (abs >= 1) return n.toFixed(2)
  return abs === 0 ? '0' : n.toPrecision(2)
}

export function fmtCount(n: number | null): string {
  if (n === null || !Number.isFinite(n)) return '?'
  return n < 1000 ? String(Math.round(n)) : fmtUsd(n)
}

/** GRAM (formerly Toncoin; the chain is still TON). */
export const fmtGram = (n: number | null): string => (n === null || !Number.isFinite(n) ? '?' : n.toFixed(2))

export const shortAddr = (a: string): string => `${a.slice(0, 6)}…${a.slice(-4)}`

export function fmtAge(since: number | null, now = Date.now()): string {
  if (since === null) return '?'
  const s = Math.max(0, (now - since) / 1000)
  if (s < 3600) return `${Math.floor(s / 60)}m`
  if (s < 86400) return `${Math.floor(s / 3600)}h`
  if (s < 365 * 86400) return `${Math.floor(s / 86400)}d`
  return `${Math.floor(s / (365 * 86400))}y`
}

/** "! 3: mint ON, low liq +1" fitted into `max` characters. */
export function flagLine(labels: string[], max = 30): string {
  if (labels.length === 0) return 'no flags'
  let line = `! ${labels.length}: `
  for (let i = 0; i < labels.length; i++) {
    const next = (i ? ', ' : '') + labels[i]
    if ((line + next).length > max) return `${line} +${labels.length - i}`
    line += next
  }
  return line
}
