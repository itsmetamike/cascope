// Ape mode: a pixel kaiju that lives on the card's chart and reacts to the rug check.
// This file is the layout brain only (no DOM), so placement can be unit tested. app/src/ape.ts paints it.
//
// The monster is spatially aware: it reads which chart pixels are lit (candles, wicks, the price
// line, the first-seen marker) and finds a spot that covers none of them while standing on a
// candle top or the floor. On a rug it climbs the tallest candle and smashes it.

export type Mood = 'clean' | 'sketchy' | 'rug' | 'aped'
export interface Rect { x: number; y: number; w: number; h: number }
export interface Point { x: number; y: number }

export const moodOf = (flags: number, aped: boolean): Mood =>
  aped ? 'aped' : flags === 0 ? 'clean' : flags < 3 ? 'sketchy' : 'rug'

/** DESTRUCTION meter, 1..10 segments. */
export const meterLevel = (flags: number) => Math.min(10, 1 + flags * 3)

export function stampText(mood: Mood, apedUsd = 0): string {
  return mood === 'clean' ? 'CLEAN' : mood === 'sketchy' ? 'SKETCHY' : mood === 'rug' ? 'RUG?!' : `APED $${apedUsd}`
}

/** Height of the band kept free at the top of the chart for the meter. */
export const METER_BAND = 16

// ---------- sprite ----------
export const CELL = 3
const COLS = 20
const ROWS = 17
export const KW = COLS * CELL
export const KH = ROWS * CELL

/** The kaiju for a mood, as rows of '#' bright, '+' mid, 'o' black, '.' empty. Faces right. */
export function kaiju(mood: Mood): string[] {
  const g = Array.from({ length: ROWS }, () => Array<string>(COLS).fill('.'))
  const put = (r: number, c: number, v = '#') => { if (r >= 0 && r < ROWS && c >= 0 && c < COLS) g[r][c] = v }
  const armsUp = mood === 'rug' || mood === 'aped'

  for (const c of [5, 9, 13]) put(0, c)                                   // spikes
  for (const c of [4, 5, 6, 8, 9, 10, 12, 13, 14]) put(1, c)
  for (let r = 2; r < 14; r++) for (let c = 3; c < 17; c++) if (!((r === 2 || r === 13) && (c === 3 || c === 16))) put(r, c)
  for (const [r, c] of [[10, 7], [11, 9], [10, 11], [12, 12], [12, 6]]) put(r, c, '+') // scales
  for (const r of [14, 15]) for (const c of [4, 5, 6, 7, 12, 13, 14, 15]) put(r, c) // legs
  for (const c of [3, 4, 5, 6, 7, 12, 13, 14, 15, 16]) put(16, c)          // feet
  for (const [r, c] of [[11, 17], [12, 17], [12, 18], [13, 18], [13, 19], [14, 19]]) put(r, c) // tail

  if (armsUp) {
    for (let r = 2; r < 9; r++) { put(r, 1); put(r, 18) }
    for (const [r, c] of [[8, 2], [8, 17], [0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [0, 17], [0, 18], [0, 19], [1, 17], [1, 18], [1, 19]]) put(r, c)
  } else {
    for (const [r, c] of [[8, 2], [9, 1], [9, 2], [10, 1], [8, 17], [9, 17], [9, 18], [10, 18]]) put(r, c)
  }

  if (mood === 'clean') {
    for (const c of [5, 6, 12, 13]) put(5, c, 'o')                       // relaxed eyes
  } else if (mood === 'aped') {
    for (let c = 4; c < 16; c++) put(4, c, 'o')                           // shades
    for (const c of [4, 5, 6, 7, 11, 12, 13, 14]) put(5, c, 'o')
    put(4, 5, '+'); put(4, 12, '+')
  } else {
    for (const r of [4, 5]) for (const c of [5, 6, 12, 13]) put(r, c, 'o')
    if (mood === 'rug') for (const [r, c] of [[3, 4], [3, 5], [4, 7], [3, 14], [3, 13], [4, 11]]) put(r, c, 'o') // angry brows
  }

  if (mood === 'rug') {                                                    // roar with teeth
    for (const r of [7, 8, 9]) for (let c = 5; c < 15; c++) put(r, c, 'o')
    for (const c of [5, 7, 9, 11, 13]) put(7, c)
    for (const c of [6, 8, 10, 12, 14]) put(9, c)
  } else {
    for (let c = 6; c < 14; c++) put(8, c, 'o')
    if (mood !== 'sketchy') { put(7, 5, 'o'); put(7, 14, 'o') }          // grin
  }
  if (mood === 'sketchy') { put(2, 18, '+'); put(3, 18, '+'); put(3, 19, '+') } // sweat drop

  return g.map(r => r.join(''))
}

// ---------- 5x7 arcade font ----------
export const FONT: Record<string, string> = {
  A: '.###.|#...#|#...#|#####|#...#|#...#|#...#', C: '.####|#....|#....|#....|#....|#....|.####',
  D: '####.|#...#|#...#|#...#|#...#|#...#|####.', E: '#####|#....|#....|####.|#....|#....|#####',
  H: '#...#|#...#|#...#|#####|#...#|#...#|#...#', I: '#####|..#..|..#..|..#..|..#..|..#..|#####',
  K: '#...#|#..#.|#.#..|##...|#.#..|#..#.|#...#', L: '#....|#....|#....|#....|#....|#....|#####',
  M: '#...#|##.##|#.#.#|#.#.#|#...#|#...#|#...#', N: '#...#|##..#|#.#.#|#..##|#...#|#...#|#...#',
  O: '.###.|#...#|#...#|#...#|#...#|#...#|.###.', P: '####.|#...#|#...#|####.|#....|#....|#....',
  R: '####.|#...#|#...#|####.|#.#..|#..#.|#...#', S: '.####|#....|#....|.###.|....#|....#|####.',
  T: '#####|..#..|..#..|..#..|..#..|..#..|..#..', U: '#...#|#...#|#...#|#...#|#...#|#...#|.###.',
  Y: '#...#|#...#|.#.#.|..#..|..#..|..#..|..#..', G: '.####|#....|#....|#.###|#...#|#...#|.###.',
  '?': '.###.|#...#|....#|..##.|..#..|.....|..#..', '!': '..#..|..#..|..#..|..#..|..#..|.....|..#..',
  $: '..#..|.####|#.#..|.###.|..#.#|####.|..#..', ' ': '.....|.....|.....|.....|.....|.....|.....',
  0: '.###.|#..##|#.#.#|#.#.#|##..#|#...#|.###.', 1: '..#..|.##..|..#..|..#..|..#..|..#..|.###.',
  2: '.###.|#...#|....#|...#.|..#..|.#...|#####', 5: '#####|#....|####.|....#|....#|#...#|.###.',
}
export const textSize = (s: string, scale: number) => ({ w: s.length * 6 * scale - scale, h: 7 * scale })
export const stampScale = (s: string) => (s.length <= 5 ? 3 : 2)
export const STAMP_PAD = 8
export function stampSize(s: string) {
  const t = textSize(s, stampScale(s))
  return { w: t.w + STAMP_PAD * 2, h: t.h + STAMP_PAD * 2 }
}

// ---------- occupancy ----------
/** Lit-pixel map of the drawn chart with a summed-area table for O(1) rectangle counts. */
export class Mask {
  private sat: Int32Array
  constructor(readonly w: number, readonly h: number, lit: ArrayLike<number>) {
    this.sat = new Int32Array((w + 1) * (h + 1))
    for (let y = 0; y < h; y++) {
      let row = 0
      for (let x = 0; x < w; x++) {
        row += lit[y * w + x] ? 1 : 0
        this.sat[(y + 1) * (w + 1) + x + 1] = this.sat[y * (w + 1) + x + 1] + row
      }
    }
  }
  /** Lit pixels inside r (clipped to the mask). */
  count(r: Rect): number {
    const x0 = Math.max(0, Math.floor(r.x)), y0 = Math.max(0, Math.floor(r.y))
    const x1 = Math.min(this.w, Math.floor(r.x + r.w)), y1 = Math.min(this.h, Math.floor(r.y + r.h))
    if (x1 <= x0 || y1 <= y0) return 0
    const W = this.w + 1
    return this.sat[y1 * W + x1] - this.sat[y0 * W + x1] - this.sat[y1 * W + x0] + this.sat[y0 * W + x0]
  }
}

export const overlap = (a: Rect, b: Rect) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))

// The sprite's solid core and its feet, relative to its top-left corner.
const core = (x: number, y: number): Rect => ({ x: x + CELL, y: y + 2 * CELL, w: KW - 2 * CELL, h: KH - 2 * CELL })
const feet = (x: number, y: number): Rect => ({ x: x + 3 * CELL, y: y + KH, w: 14 * CELL, h: 3 })

export interface ApeLayout {
  kaiju: Rect
  mirror: boolean          // true = faces left
  climb: Rect | null       // the candle body being smashed
  burst: Point | null      // centre of the SMASH burst
  stamp: Rect
}

export const BURST = { rx: 40, ry: 24 }
const burstRect = (p: Point): Rect => ({ x: p.x - BURST.rx, y: p.y - BURST.ry, w: BURST.rx * 2, h: BURST.ry * 2 })

/** Best spot that covers no chart and stands on something, leaning toward preferX. */
export function perch(mask: Mask, top: number, preferX: number): Rect {
  let best: Rect | null = null
  let bestScore = Infinity
  for (let y = top; y + KH <= mask.h; y += 2) {
    for (let x = 0; x + KW <= mask.w; x += 2) {
      const hit = mask.count(core(x, y))
      if (hit > 8) continue
      const onFloor = y + KH >= mask.h - 2
      const support = mask.count(feet(x, y))
      if (!onFloor && support < 6) continue
      // candle tops beat the floor, then stay close to where the price is now
      const score = hit * 25 + (onFloor ? 40 : 0) + Math.abs(x + KW / 2 - preferX) * 0.5
      if (score < bestScore) { bestScore = score; best = { x, y, w: KW, h: KH } }
    }
  }
  // nowhere clean: least-covered floor spot
  if (!best) {
    const y = mask.h - KH
    let bx = 0, bh = Infinity
    for (let x = 0; x + KW <= mask.w; x += 2) { const h = mask.count(core(x, y)); if (h < bh) { bh = h; bx = x } }
    best = { x: bx, y, w: KW, h: KH }
  }
  return best
}

/** Rug: grab the tallest candle body like a building. Null when there's nothing worth climbing. */
export function climb(mask: Mask, bodies: Rect[], top: number): { kaiju: Rect; mirror: boolean; target: Rect; burst: Point } | null {
  const target = bodies.reduce<Rect | null>((a, b) => (!a || b.h > a.h ? b : a), null)
  if (!target || target.h < KH * 0.5) return null
  const y = Math.min(mask.h - KH, Math.max(top, target.y + 2))
  const grip = 6 * CELL / 2                     // how far the fist reaches into the candle
  // right fist on the candle's left edge, or mirrored on its right edge: whichever side is clearer
  const sides = [
    { x: target.x - KW + grip, mirror: false },
    { x: target.x + target.w - grip, mirror: true },
  ].filter(s => s.x >= 0 && s.x + KW <= mask.w)
  if (!sides.length) return null
  const { x, mirror } = sides.reduce((a, b) => (mask.count(core(b.x, y)) < mask.count(core(a.x, y)) ? b : a))
  const fist = mirror ? x + CELL : x + KW - CELL
  // the burst sits on the candle, just past the fist, so it never hides the monster or the meter
  const bx = fist + (mirror ? -1 : 1) * Math.round(BURST.rx * 0.8)
  return { kaiju: { x, y, w: KW, h: KH }, mirror, target, burst: { x: bx, y: Math.max(top + BURST.ry, y + CELL) } }
}

/** Stamp goes where it hides the least chart, never on the monster or the burst. */
export function placeStamp(mask: Mask, size: { w: number; h: number }, top: number, avoid: Rect[]): Rect {
  const m = 6
  const xs = [m, mask.w - size.w - m]
  const ys = [top + 2, Math.round((mask.h - size.h) / 2), mask.h - size.h - m]
  let best: Rect = { x: m, y: top + 2, ...size }
  let bestScore = Infinity
  for (const y of ys) for (const x of xs) {
    const r = { x, y, ...size }
    const score = mask.count(r) + avoid.reduce((s, a) => s + overlap(r, a) * 100, 0) + (y === top + 2 ? 0 : 5)
    if (score < bestScore) { bestScore = score; best = r }
  }
  return best
}

export function layoutApe(mask: Mask, bodies: Rect[], mood: Mood, stamp: string, top = METER_BAND): ApeLayout {
  const last = bodies[bodies.length - 1]
  const preferX = last ? last.x + last.w / 2 : mask.w
  const c = mood === 'rug' ? climb(mask, bodies, top) : null
  const k = c?.kaiju ?? perch(mask, top, preferX)
  const burst = c?.burst ?? null
  const avoid = [k, ...(burst ? [burstRect(burst)] : [])]
  return { kaiju: k, mirror: c?.mirror ?? false, climb: c?.target ?? null, burst, stamp: placeStamp(mask, stampSize(stamp), top, avoid) }
}
