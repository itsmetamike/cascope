// Ape mode painter: reads the drawn chart, asks shared/ape where everything goes, then paints the
// kaiju, the verdict stamp, the DESTRUCTION meter and (on a rug) the smash, in the display's greys.
import {
  BURST, CELL, FONT, Mask, METER_BAND, STAMP_PAD, kaiju, layoutApe, meterLevel, moodOf, stampScale, stampText, textSize,
  type Mood, type Rect,
} from '@hu/shared/ape'

const grey = (l: number) => { const v = Math.round((l / 15) * 255); return `rgb(${v},${v},${v})` }
const HI = grey(15)
const MID = grey(7)
const SHADOW = grey(5)
const LIT = 60 // brighter than this counts as chart (grid and volume bars are dimmer)

/** Paints ape mode over a chart drawn with drawChart(..., top = METER_BAND). Returns the mood. */
export function drawApe(cv: HTMLCanvasElement, bodies: Rect[], flags: number, apedUsd: number | null): Mood {
  const g = cv.getContext('2d')!
  const { width: w, height: h } = cv
  const mood = moodOf(flags, apedUsd !== null)

  // what the monster can see: lit pixels, plus every candle body counted solid (hollow ones too)
  const px = g.getImageData(0, 0, w, h).data
  const lit = new Uint8Array(w * h)
  for (let i = 0; i < w * h; i++) lit[i] = px[i * 4 + 1] > LIT ? 1 : 0
  for (const b of bodies) for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) lit[y * w + x] = 1
  const label = stampText(mood, apedUsd ?? 0)
  const l = layoutApe(new Mask(w, h, lit), bodies, mood, label, METER_BAND)

  meter(g, meterLevel(flags))
  if (l.climb) cracks(g, l.climb, l.mirror)
  sprite(g, kaiju(mood), l.kaiju, l.mirror)
  if (l.burst) burst(g, l.burst.x, l.burst.y, l.mirror)
  stamp(g, l.stamp, label)
  return mood
}

function text(g: CanvasRenderingContext2D, x: number, y: number, s: string, scale: number, shadow = true) {
  for (const pass of shadow ? [0, 1] : [1]) {
    g.fillStyle = pass ? HI : SHADOW
    const off = pass ? 0 : Math.max(1, scale >> 1)
    ;[...s].forEach((ch, i) => FONT[ch].split('|').forEach((row, r) => [...row].forEach((v, c) => {
      if (v === '#') g.fillRect(x + (i * 6 + c) * scale + off, y + r * scale + off, scale, scale)
    })))
  }
}

function meter(g: CanvasRenderingContext2D, level: number) {
  const lw = textSize('DESTRUCTION', 1).w
  g.fillStyle = '#000'
  g.fillRect(0, 0, 6 + lw + 10 * 8 + 4, METER_BAND - 2)
  text(g, 3, 3, 'DESTRUCTION', 1, false)
  const x0 = 3 + lw + 5
  for (let i = 0; i < 10; i++) {
    if (i < level) { g.fillStyle = HI; g.fillRect(x0 + i * 8, 3, 6, 7) }
    else { g.strokeStyle = MID; g.lineWidth = 1; g.strokeRect(x0 + i * 8 + 0.5, 3.5, 5, 6) }
  }
}

function stamp(g: CanvasRenderingContext2D, r: Rect, s: string) {
  g.fillStyle = '#000'
  g.fillRect(r.x - 1, r.y - 1, r.w + 2, r.h + 2)
  g.strokeStyle = HI
  g.lineWidth = 2
  g.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2)
  g.strokeStyle = MID
  g.lineWidth = 1
  g.strokeRect(r.x + 4.5, r.y + 4.5, r.w - 9, r.h - 9)
  text(g, r.x + STAMP_PAD, r.y + STAMP_PAD, s, stampScale(s))
}

function sprite(g: CanvasRenderingContext2D, rows: string[], at: Rect, mirror: boolean) {
  const cells: [number, number, string][] = []
  rows.forEach((row, r) => [...row].forEach((v, c) => { if (v !== '.') cells.push([r, mirror ? row.length - 1 - c : c, v]) }))
  g.fillStyle = '#000' // 1px black outline so it reads over candles
  for (const [r, c] of cells) g.fillRect(at.x + c * CELL - 1, at.y + r * CELL - 1, CELL + 2, CELL + 2)
  for (const [r, c, v] of cells) {
    g.fillStyle = v === '#' ? HI : v === '+' ? MID : '#000'
    g.fillRect(at.x + c * CELL, at.y + r * CELL, CELL, CELL)
  }
}

function burst(g: CanvasRenderingContext2D, cx: number, cy: number, mirror: boolean) {
  g.beginPath()
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12
    const k = i % 2 ? 0.6 : 1
    g.lineTo(cx + BURST.rx * k * Math.cos(a), cy + BURST.ry * k * Math.sin(a))
  }
  g.closePath()
  g.fillStyle = '#000'
  g.fill()
  g.strokeStyle = HI
  g.lineWidth = 1
  g.stroke()
  const t = textSize('SMASH', 2)
  text(g, Math.round(cx - t.w / 2), Math.round(cy - t.h / 2), 'SMASH', 2)
  // debris flies away from the monster
  const dir = mirror ? -1 : 1
  g.fillStyle = HI
  for (const [dx, dy, s] of [[48, -14, 5], [56, 6, 4], [44, 20, 6], [64, -4, 3], [38, -22, 3]]) g.fillRect(cx + dir * dx, cy + dy, s, s)
}

function cracks(g: CanvasRenderingContext2D, b: Rect, mirror: boolean) {
  // a jagged split down the candle from where the fist lands
  const solid = g.getImageData(b.x + (b.w >> 1), b.y + (b.h >> 1), 1, 1).data[1] > LIT
  g.strokeStyle = solid ? '#000' : HI
  g.lineWidth = 2
  const from = mirror ? b.x + b.w - 2 : b.x + 2
  const step = mirror ? -1 : 1
  for (const start of [0.15, 0.55]) {
    g.beginPath()
    let x = from
    let y = b.y + b.h * start
    g.moveTo(x, y)
    for (let i = 0; i < 4 && y < b.y + b.h - 4; i++) {
      x += step * Math.min(b.w * 0.3, 12) * (i % 2 ? 0.4 : 1)
      y += Math.min(16, b.h * 0.08) * (i % 2 ? 1.4 : 0.6)
      x = Math.max(b.x + 1, Math.min(b.x + b.w - 1, x))
      g.lineTo(x, y)
    }
    g.stroke()
  }
}
