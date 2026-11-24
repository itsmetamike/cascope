// Everything that touches the Even Hub bridge. Calls go through one queue because image sends
// must never overlap, and a page rebuild must finish before its containers are written to.
import {
  waitForEvenAppBridge, CreateStartUpPageContainer, RebuildPageContainer, TextContainerProperty,
  ImageContainerProperty, ImageRawDataUpdate, ImageRawDataUpdateResult, TextContainerUpgrade,
} from '@evenrealities/even_hub_sdk'
import { png, tile, TILE_H, TILE_W } from './chart'

export type Page = 'status' | 'card' | 'full'

const W = 576
const H = 288

// containers on each page
const ID = {
  bg: { containerID: 1, containerName: 'bg' },
  chartTop: { containerID: 2, containerName: 'c1' },
  chartBottom: { containerID: 3, containerName: 'c2' },
  stats: { containerID: 4, containerName: 'stats' },
  actions: { containerID: 5, containerName: 'act' },
  status: { containerID: 6, containerName: 'status' },
}
const fullTile = (i: number) => ({ containerID: 10 + i, containerName: `f${i}` })

export const bridge = await waitForEvenAppBridge()

let tail: Promise<unknown> = Promise.resolve()
export function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const run = tail.then(job, job)
  tail = run.catch(() => {})
  return run
}

let current: Page | null = null
let started = false
export const currentPage = () => current

// A full-screen text box that captures input under the image containers.
const inputLayer = () => new TextContainerProperty({ ...ID.bg, xPosition: 0, yPosition: 0, width: W, height: H, content: ' ', isEventCapture: 1, zOrderIndex: 0 })

function layout(page: Page, statsText = '', actionText = '', statusText = '') {
  if (page === 'status') {
    return {
      containerTotalNum: 1,
      textObject: [new TextContainerProperty({ ...ID.status, xPosition: 16, yPosition: 16, width: W - 32, height: H - 32, content: statusText, isEventCapture: 1, zOrderIndex: 0 })],
    }
  }
  if (page === 'card') {
    return {
      containerTotalNum: 5,
      textObject: [
        inputLayer(),
        new TextContainerProperty({ ...ID.stats, xPosition: 296, yPosition: 2, width: 278, height: 196, content: statsText, isEventCapture: 0, zOrderIndex: 3 }),
        new TextContainerProperty({ ...ID.actions, xPosition: 296, yPosition: 204, width: 278, height: 82, content: actionText, isEventCapture: 0, zOrderIndex: 4 }),
      ],
      imageObject: [
        new ImageContainerProperty({ ...ID.chartTop, xPosition: 0, yPosition: 0, width: TILE_W, height: TILE_H, zOrderIndex: 1 }),
        new ImageContainerProperty({ ...ID.chartBottom, xPosition: 0, yPosition: TILE_H, width: TILE_W, height: TILE_H, zOrderIndex: 2 }),
      ],
    }
  }
  return {
    containerTotalNum: 5,
    textObject: [inputLayer()],
    imageObject: [0, 1, 2, 3].map(i => new ImageContainerProperty({
      ...fullTile(i), xPosition: (i % 2) * TILE_W, yPosition: Math.floor(i / 2) * TILE_H, width: TILE_W, height: TILE_H, zOrderIndex: 1 + i,
    })),
  }
}

async function show(page: Page, texts: { stats?: string; actions?: string; status?: string } = {}) {
  const l = layout(page, texts.stats, texts.actions, texts.status)
  if (!started) {
    started = true
    await bridge.createStartUpPageContainer(new CreateStartUpPageContainer(l))
  } else {
    await bridge.rebuildPageContainer(new RebuildPageContainer(l))
  }
  current = page
}

async function image(target: { containerID: number; containerName: string }, cv: HTMLCanvasElement, log: (s: string) => void) {
  const t0 = performance.now()
  const r = await bridge.updateImageRawData(new ImageRawDataUpdate({ ...target, imageData: await png(cv) }))
  if (r !== ImageRawDataUpdateResult.success) log(`image send failed ${target.containerName} ${r}`)
  return performance.now() - t0
}

/** Status page (pairing, connection). Updates text in place when already showing. */
export const showStatus = (text: string) => enqueue(async () => {
  if (current === 'status') await bridge.textContainerUpgrade(new TextContainerUpgrade({ ...ID.status, content: text }))
  else await show('status', { status: text })
})

/** Card page: chart drawn at 288x288 and sent as two stacked tiles. Returns send time in ms. */
export const showCard = (chart: HTMLCanvasElement, stats: string, actions: string, log: (s: string) => void) => enqueue(async () => {
  await show('card', { stats, actions })
  return (await image(ID.chartTop, tile(chart, 0, 0), log)) + (await image(ID.chartBottom, tile(chart, 0, TILE_H), log))
})

/** Full chart: 576x288 as four tiles. Returns send time in ms. */
export const showFull = (chart: HTMLCanvasElement, log: (s: string) => void) => enqueue(async () => {
  await show('full')
  let ms = 0
  for (let i = 0; i < 4; i++) ms += await image(fullTile(i), tile(chart, (i % 2) * TILE_W, Math.floor(i / 2) * TILE_H), log)
  return ms
})

/** Rewrite the action lines on the card page without resending the chart. */
export const setActions = (text: string) => enqueue(async () => {
  if (current !== 'card') return false
  return bridge.textContainerUpgrade(new TextContainerUpgrade({ ...ID.actions, content: text }))
})
