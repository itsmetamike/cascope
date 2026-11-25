// Candle chart for the G2's 4-bit green display. With one hue, brightness carries meaning:
// up candles hollow, down candles solid, volume dim, grid barely on, dashed last price, and a
// triangle under the candle where this CA first reached you.
import type { Candle } from '@hu/shared/token'
import type { Rect } from '@hu/shared/ape'

export const TILE_W = 288
export const TILE_H = 144

const level = (l: number) => { const v = Math.round((l / 15) * 255); return `rgb(${v},${v},${v})` }

/** Draws the chart and returns each candle body's box, so ape mode can see where the candles are.
 *  `top` keeps a band free above the plot (ape mode's meter lives there). */
export function drawChart(cv: HTMLCanvasElement, w: number, h: number, all: Candle[], firstSeenAt: number | null, count: number, top = 4): Rect[] {
  cv.width = w
  cv.height = h
  const g = cv.getContext('2d')!
  g.imageSmoothingEnabled = false
  g.fillStyle = '#000'
  g.fillRect(0, 0, w, h)

  const cs = all.slice(-count)
  if (cs.length < 2) {
    g.fillStyle = level(10)
    g.font = '20px monospace'
    g.fillText('no chart data', 12, h / 2)
    return []
  }

  const pad = 4
  const volH = Math.round(h * 0.16)
  const plotH = h - volH - pad * 2 - top
  const hi = Math.max(...cs.map(c => c.h))
  const lo = Math.min(...cs.map(c => c.l))
  const range = hi - lo || hi * 0.01 || 1
  const py = (p: number) => top + (1 - (p - lo) / range) * plotH
  const slot = (w - pad * 2) / cs.length
  const bodyW = Math.max(2, Math.floor(slot * 0.6))
  const left = (i: number) => Math.round(pad + i * slot + (slot - bodyW) / 2)
  const vmax = Math.max(...cs.map(c => c.v)) || 1

  g.fillStyle = level(1)
  for (let i = 1; i < 4; i++) g.fillRect(pad, Math.round(top + (plotH * i) / 4), w - pad * 2, 1)

  const bodies: Rect[] = []
  cs.forEach((c, i) => {
    const x = left(i)
    const vh = Math.round((c.v / vmax) * (volH - 2))
    g.fillStyle = level(2)
    g.fillRect(x, h - pad - vh, bodyW, vh)

    g.fillStyle = level(11)
    g.fillRect(x + Math.floor(bodyW / 2), Math.round(py(c.h)), 1, Math.max(1, Math.round(py(c.l) - py(c.h))))

    const bodyTop = Math.round(py(Math.max(c.o, c.c)))
    const bodyH = Math.max(1, Math.round(Math.abs(py(c.o) - py(c.c))))
    bodies.push({ x, y: bodyTop, w: bodyW, h: bodyH })
    if (c.c >= c.o) {
      g.fillStyle = '#000'
      g.fillRect(x, bodyTop, bodyW, bodyH)
      g.strokeStyle = level(15)
      g.lineWidth = 1
      g.strokeRect(x + 0.5, bodyTop + 0.5, bodyW - 1, Math.max(0, bodyH - 1))
    } else {
      g.fillStyle = level(15)
      g.fillRect(x, bodyTop, bodyW, bodyH)
    }
  })

  const lastY = Math.round(py(cs[cs.length - 1].c))
  g.fillStyle = level(13)
  for (let x = pad; x < w - pad; x += 6) g.fillRect(x, lastY, 3, 1)

  if (firstSeenAt !== null) {
    // the last candle that opened at or before the first sighting, clamped to the window
    const after = cs.findIndex(c => c.t > firstSeenAt)
    const i = after === -1 ? cs.length - 1 : Math.max(0, after - 1)
    const x = Math.round(pad + i * slot + slot / 2)
    const y = Math.min(h - volH - 10, Math.round(py(cs[i].l)) + 5)
    g.fillStyle = level(15)
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x - 5, y + 8)
    g.lineTo(x + 5, y + 8)
    g.closePath()
    g.fill()
  }
  return bodies
}

/** Cut a 288x144 tile (the largest image container the G2 accepts). */
export function tile(src: HTMLCanvasElement, sx: number, sy: number): HTMLCanvasElement {
  const t = document.createElement('canvas')
  t.width = TILE_W
  t.height = TILE_H
  t.getContext('2d')!.drawImage(src, sx, sy, TILE_W, TILE_H, 0, 0, TILE_W, TILE_H)
  return t
}

/** The host takes PNG bytes and converts them to 4-bit grey itself. */
export async function png(cv: HTMLCanvasElement): Promise<number[]> {
  const blob = await new Promise<Blob>(res => cv.toBlob(b => res(b!), 'image/png'))
  return Array.from(new Uint8Array(await blob.arrayBuffer()))
}
