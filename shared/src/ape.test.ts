import { describe, expect, it } from 'vitest'
import {
  CELL, FONT, KH, KW, Mask, METER_BAND, climb, kaiju, layoutApe, meterLevel, moodOf, overlap, perch, stampSize, stampText, type Rect,
} from './ape'

const W = 288
const H = 288

/** A fake chart: filled candle bodies plus 1px wicks, the way the renderer lights pixels. */
function chart(bodies: Rect[], wicks: Rect[] = []) {
  const lit = new Uint8Array(W * H)
  for (const r of [...bodies, ...wicks]) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) lit[y * W + x] = 1
  return new Mask(W, H, lit)
}

// 24 candles stepping down from top-left to bottom-right, like a bleeding chart
const slope: Rect[] = Array.from({ length: 24 }, (_, i) => ({ x: 4 + i * 11 + 2, y: METER_BAND + 10 + i * 8, w: 7, h: 20 }))

const core = (k: Rect) => ({ x: k.x + CELL, y: k.y + 2 * CELL, w: KW - 2 * CELL, h: KH - 2 * CELL })
const feet = (k: Rect) => ({ x: k.x + 3 * CELL, y: k.y + KH, w: 14 * CELL, h: 3 })

describe('ape mode', () => {
  it('maps flags and buys to moods and meter levels', () => {
    expect([0, 1, 2, 3, 5].map(f => moodOf(f, false))).toEqual(['clean', 'sketchy', 'sketchy', 'rug', 'rug'])
    expect(moodOf(4, true)).toBe('aped')
    expect([0, 1, 3, 8].map(meterLevel)).toEqual([1, 4, 10, 10])
  })

  it('has a full sprite for every mood and glyphs for every stamp', () => {
    for (const m of ['clean', 'sketchy', 'rug', 'aped'] as const) {
      const g = kaiju(m)
      expect(g).toHaveLength(17)
      for (const row of g) expect(row).toHaveLength(20)
    }
    const words = [stampText('clean'), stampText('sketchy'), stampText('rug'), ...[25, 100, 250].map(s => stampText('aped', s)), 'SMASH', 'DESTRUCTION']
    for (const ch of words.join('')) expect(FONT[ch], ch).toBeDefined()
  })

  it('perches without covering the chart, standing on something', () => {
    const mask = chart(slope)
    const k = perch(mask, METER_BAND, W)
    expect(mask.count(core(k))).toBeLessThanOrEqual(8)
    expect(k.y + KH >= H - 2 || mask.count(feet(k)) >= 6).toBe(true)
    expect(k.y).toBeGreaterThanOrEqual(METER_BAND)
  })

  it('prefers a candle top to the floor', () => {
    const tower: Rect = { x: 200, y: 180, w: 70, h: 108 } // a wide block it can stand on
    const mask = chart([tower])
    const k = perch(mask, METER_BAND, 235)
    expect(k.y + KH).toBeLessThanOrEqual(tower.y + 1)
    expect(mask.count(feet(k))).toBeGreaterThanOrEqual(6)
  })

  it('climbs the tallest candle on a rug, and mirrors when there is no room on the left', () => {
    const giant: Rect = { x: 172, y: 20, w: 40, h: 190 }
    const small: Rect = { x: 30, y: 200, w: 30, h: 10 }
    const c = climb(chart([small, giant]), [small, giant], METER_BAND)!
    expect(c.target).toBe(giant)
    expect(c.mirror).toBe(false)
    expect(c.kaiju.x + KW).toBeGreaterThan(giant.x)        // fist reaches into the candle
    expect(c.kaiju.x).toBeLessThan(giant.x)
    expect(c.burst.y - 24).toBeGreaterThanOrEqual(METER_BAND) // burst stays below the meter
    const burst = { x: c.burst.x - 40, y: c.burst.y - 24, w: 80, h: 48 }
    expect(overlap(burst, c.kaiju)).toBeLessThanOrEqual(80 * 48 * 0.15) // and mostly off the monster

    const leftGiant: Rect = { x: 10, y: 20, w: 40, h: 190 }
    const m = climb(chart([leftGiant]), [leftGiant], METER_BAND)!
    expect(m.mirror).toBe(true)
    expect(m.kaiju.x).toBeLessThan(leftGiant.x + leftGiant.w)
    expect(m.kaiju.x + KW).toBeLessThanOrEqual(W)
  })

  it('does not climb a chart with nothing tall', () => {
    expect(climb(chart(slope), slope, METER_BAND)).toBeNull()
  })

  it('keeps the stamp off the monster and the burst', () => {
    const giant: Rect = { x: 172, y: 20, w: 40, h: 190 }
    for (const [mood, bodies] of [['rug', [giant]], ['clean', slope], ['aped', slope]] as const) {
      const s = stampText(mood, 250)
      const l = layoutApe(chart(bodies as Rect[]), bodies as Rect[], mood, s)
      expect(overlap(l.stamp, l.kaiju), mood).toBe(0)
      if (l.burst) expect(overlap(l.stamp, { x: l.burst.x - 40, y: l.burst.y - 24, w: 80, h: 48 })).toBe(0)
      expect(l.stamp.w).toBe(stampSize(s).w)
      expect(l.stamp.y).toBeGreaterThanOrEqual(METER_BAND)
    }
  })
})
