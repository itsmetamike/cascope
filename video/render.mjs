// Renders video.html frame by frame with headless Chrome/Brave and pipes the frames to ffmpeg.
//   node render.mjs stills 1,20,36,...         -> out/still_<t>.png for review
//   node render.mjs video [from] [to] [audio]  -> out/cascope.mp4 (30 fps, 1920x1080)
import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'

const [mode = 'stills', a = '', b = '', audioArg = ''] = process.argv.slice(2)
const FPS = 30
mkdirSync('out', { recursive: true })
const chromeCandidates = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  '/usr/bin/brave-browser',
  '/usr/bin/google-chrome',
].filter(Boolean)
const executablePath = chromeCandidates.find(p => existsSync(p))
if (!executablePath) throw new Error('No Chrome/Brave binary found; set CHROME_PATH')
const browser = await chromium.launch({ executablePath, args: ['--disable-gpu', '--hide-scrollbars', '--force-color-profile=srgb'] })
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })
page.on('pageerror', e => console.error('page error:', e.message))
await page.goto('file://' + process.cwd() + '/video.html')
const end = await page.evaluate(() => window.ready)
console.log('timeline length', end, 's')

if (mode === 'stills') {
  for (const t of a.split(',').map(Number)) {
    await page.evaluate(t => seek(t), t)
    await page.screenshot({ path: `out/still_${String(t).replace('.', '_')}.png` })
    console.log('still', t)
  }
} else {
  const from = Number(a || 0), to = Number(b || end)
  const audioPath = audioArg || (existsSync('out/mix.wav') ? 'out/mix.wav' : '')
  const out = from === 0 && !b ? 'out/cascope.mp4' : `out/part_${from}_${to}.mp4`
  const ffArgs = ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-']
  if (audioPath && from === 0 && !b) ffArgs.push('-i', audioPath)
  ffArgs.push('-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p')
  if (audioPath && from === 0 && !b) ffArgs.push('-c:a', 'aac', '-b:a', '192k', '-shortest')
  ffArgs.push('-movflags', '+faststart', out)
  const ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'inherit', 'inherit'] })
  const n0 = Math.round(from * FPS), n1 = Math.round(to * FPS)
  const t0 = Date.now()
  for (let n = n0; n < n1; n++) {
    await page.evaluate(t => seek(t), n / FPS)
    const buf = await page.screenshot({ type: 'jpeg', quality: 95 })
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r))
    if (n % 300 === 0) console.log(`frame ${n}/${n1} · ${((Date.now() - t0) / 1000).toFixed(0)} s`)
  }
  ff.stdin.end()
  await new Promise(r => ff.on('close', r))
  console.log('wrote', out)
}
await browser.close()
