// Generates ElevenLabs voice-over (pronouncing "C-A Scope") + authentic 4-channel NES 8-bit chiptune
// background music (with automatic VO ducking + Ape Mode boss theme) + procedural retro-HUD SFX,
// and mixes them to out/mix.wav (44.1 kHz stereo) synced to video.html's exact 134.5s timeline.
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'

const HOME = process.env.HOME
const OUT = 'out'
const VO_DIR = 'out/vo'
mkdirSync(VO_DIR, { recursive: true })
for (const tmp of ['test_ca_1.mp3', 'test_ca_2.mp3']) {
  if (existsSync(`${VO_DIR}/${tmp}`)) unlinkSync(`${VO_DIR}/${tmp}`)
}

const envText = readFileSync(`${HOME}/.config/cascope/elevenlabs.env`, 'utf8')
const API_KEY = envText.match(/ELEVENLABS_API_KEY=(.+)/)?.[1]?.trim()
if (!API_KEY) throw new Error('ELEVENLABS_API_KEY missing in ~/.config/cascope/elevenlabs.env')

// Chris: crisp, calm, dry US narrator (no hype)
const VOICE_ID = process.env.ELEVENLABS_VOICE_ID || 'iP95p4xoKVk53GoZ742B'
const TOTAL_SEC = 135.3
const SR = 44100

// Voice-over segments synced to the 134.5s video.html timeline (100% natural speed, C-A Scope pronunciation):
export const VO_SEGMENTS = [
  ['02_problem',    3.6,  5.6, 'Token calls hit Telegram all day. Checking one means phone out, paste, squint, and miss the move.'],
  ['03_watch',      9.5, 12.1, 'Add C-A Scope Bot to your group with slash-watch. A second after a call lands, it is on your Even G2: live chart, liquidity, holders, supply control, and rug flags.'],
  ['04_buy',       22.0, 12.0, 'Clean token? Double-tap. No phone, no confirm screen. Ston-fi\'s testnet router is down, so the live demo signs the order on-chain—and the swap path is already built.'],
  ['05_fund',      34.4, 11.8, 'How do the glasses sign without your phone? Open the Telegram Mini App and top up once over TON Connect—Tonkeeper on testnet, Gram Wallet on mainnet. Capped at five hundred dollars a day.'],
  ['06_track',     46.6, 10.2, 'No alpha group? Track up to three mainnet wallets with slash-track. Real DEX buys and sells pop straight to your glasses—transfers skipped, and sells are auto-flagged.'],
  ['07_burst',     57.3,  6.5, 'Calls arrive in bursts. They queue one card at a time—swipe past two fifty for the next.'],
  ['08_flag',      64.3, 11.5, 'Fresh launch: eight hundred ninety dollars of liquidity, two rug flags. Double-tap is blocked. Buying past flags takes a deliberate hold—never by accident.'],
  ['09_chart_fwd', 76.3,  8.0, 'Tap for the full forty-eight candle chart. And for channels you don\'t run, forward the call in one tap.'],
  ['10_ape_1',     86.2,  7.2, 'And for the degens: swipe up three times for ape mode. On a rug, our pixel kaiju climbs the biggest candle and smashes it.'],
  ['10_ape_2',     93.8, 10.2, 'On a clean chart, it scans the lit pixels to stand without covering a candle. Double-tap to buy—shades on. Even past flags, it rides every card.'],
  ['11_arch',     104.5, 11.5, 'Under the hood: Telegram Bot and Mini App, a Cloudflare Worker with one Durable Object per glasses, live TonAPI and CoinGecko data, and a W5 wallet per device.'],
  ['12_safety',   116.4,  6.5, 'Testnet only, bounded spend with a five hundred dollar daily cap, hold past flags, and zero AI reading your messages.'],
  ['13_withdraw', 123.2,  5.9, 'Done for the day? Slash-withdraw sends every remaining Gram back to the funding wallet.'],
  ['14_end',      129.8,  5.2, 'C-A Scope. Spot it, rug-check it, buy it—right on your Even G2.'],
]

async function synthVoice(id, text) {
  const hash = createHash('sha1').update(`${VOICE_ID}:${text}`).digest('hex').slice(0, 8)
  const file = `${VO_DIR}/${id}_${hash}.mp3`
  if (existsSync(file)) return file
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': API_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({
      text,
      model_id: 'eleven_turbo_v2_5',
      voice_settings: { stability: 0.62, similarity_boost: 0.78, style: 0.08, speed: 1.08 },
    }),
  })
  if (!r.ok) throw new Error(`ElevenLabs ${id} failed: ${r.status} ${await r.text()}`)
  writeFileSync(file, Buffer.from(await r.arrayBuffer()))
  console.log('synthesized', id)
  return file
}

function probeDur(file) {
  const out = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', file], { encoding: 'utf8' })
  return Number(out.trim())
}

// ---------- 4-Channel NES 8-Bit Chiptune Music + Procedural Retro-HUD SFX ----------
const midiHz = m => 440 * Math.pow(2, (m - 69) / 12)
const pulse = (phase, duty = 0.25) => ((phase % 1) < duty ? 1 : -1)
const tri = (phase) => { const p = phase % 1; return p < 0.5 ? 4 * p - 1 : 3 - 4 * p }

function makeChiptuneAndSfx(voSpans) {
  const N = Math.ceil(TOTAL_SEC * SR)
  const L = new Float32Array(N)
  const R = new Float32Array(N)
  const add = (t0, dur, fn, gain = 1) => {
    const i0 = Math.max(0, Math.floor(t0 * SR))
    const i1 = Math.min(N, Math.floor((t0 + dur) * SR))
    for (let i = i0; i < i1; i++) {
      const lt = (i - i0) / SR
      const v = fn(lt, dur) * gain
      L[i] += v; R[i] += v
    }
  }
  const addStereo = (t0, dur, fnL, fnR, gain = 1) => {
    const i0 = Math.max(0, Math.floor(t0 * SR))
    const i1 = Math.min(N, Math.floor((t0 + dur) * SR))
    for (let i = i0; i < i1; i++) {
      const lt = (i - i0) / SR
      L[i] += fnL(lt, dur) * gain
      R[i] += fnR(lt, dur) * gain
    }
  }

  // Smooth sidechain ducking factor so 8-bit music grooves loudly in gaps & drops cleanly under VO
  const duckAt = (t) => {
    for (const [a, b] of voSpans) {
      if (t >= a - 0.12 && t <= b + 0.15) {
        const inRamp = Math.min(1, Math.max(0, (t - (a - 0.12)) / 0.12))
        const outRamp = Math.min(1, Math.max(0, ((b + 0.15) - t) / 0.15))
        return 1 - 0.48 * Math.min(inRamp, outRamp)
      }
    }
    return 1.0
  }

  // 124 BPM authentic 8-bit chiptune (16th note = 0.12097s, 1 bar = 16 steps = 1.9355s)
  const step = 60 / 124 / 4
  // 4-bar chord progression in A minor: Am -> F -> C -> G (bars 0..3), Am -> F -> Dm -> E (bars 4..7)
  const chords = [
    { bass: 45, arp: [57, 60, 64, 69] }, // Am
    { bass: 41, arp: [53, 57, 60, 65] }, // F
    { bass: 48, arp: [60, 64, 67, 72] }, // C
    { bass: 43, arp: [55, 59, 62, 67] }, // G
    { bass: 45, arp: [57, 60, 64, 69] }, // Am
    { bass: 41, arp: [53, 57, 60, 65] }, // F
    { bass: 50, arp: [62, 65, 69, 74] }, // Dm
    { bass: 40, arp: [52, 56, 59, 64] }, // E
  ]
  // Catchy 8-bit arcade melody (MIDI notes per 8th note across 4 bars = 32 eighth notes; 0 = rest)
  const mainMelody = [
    69, 0, 72, 76, 74, 72, 69, 0,
    65, 0, 69, 72, 71, 69, 65, 0,
    67, 0, 72, 76, 79, 76, 72, 0,
    74, 72, 71, 67, 69, 0, 64, 0,
  ]
  // Faster, higher-energy Ape Mode boss melody (16th-note arcade riff!)
  const bossMelody = [
    69, 72, 76, 72, 81, 0, 79, 76, 74, 72, 76, 72, 69, 0, 64, 67,
    65, 69, 72, 69, 77, 0, 76, 72, 74, 71, 67, 71, 76, 0, 79, 76,
  ]

  // Quantized 8-bit LFSR-style noise helper
  let lfsr = 0x7fff
  const nextNoise = () => {
    const bit = ((lfsr >> 0) ^ (lfsr >> 1)) & 1
    lfsr = (lfsr >> 1) | (bit << 14)
    return (lfsr & 1) ? 1 : -1
  }

  for (let s = 0; s * step < TOTAL_SEC - 0.6; s++) {
    const t = s * step
    // Dramatic 1.7s silence right before Ape Mode SMASH!
    if (t >= 84.4 && t < 86.1) continue

    const isTitle = t < 3.5
    const isApe = t >= 86.1 && t < 104.2
    const isEnd = t >= 129.3
    const highEnergy = isTitle || isApe || isEnd
    const tail = t > TOTAL_SEC - 3.0 ? Math.max(0, (TOTAL_SEC - 0.6 - t) / 2.4) : 1
    const duck = duckAt(t) * tail

    const bar = Math.floor(s / 16) % 8
    const inBar = s % 16
    const ch = chords[bar]

    // CH3: NES Triangle Bass (pumping octave 8th notes)
    if (inBar % 2 === 0) {
      const oct = (inBar % 4 === 2) ? 12 : 0
      const hz = midiHz(ch.bass + oct)
      const g = (highEnergy ? 0.095 : 0.068) * duck
      add(t, step * 1.85, (lt) => {
        const env = Math.min(1, lt / 0.005) * Math.exp(-lt * 4.5)
        return tri(hz * lt) * env
      }, g)
    }

    // CH2: Classic 12.5% Pulse 16th-note NES Arpeggio
    {
      const arpNote = ch.arp[inBar % 4] + (isApe && inBar >= 8 ? 12 : 0)
      const hz = midiHz(arpNote)
      const g = (highEnergy ? 0.042 : 0.026) * duck
      const panL = (inBar % 2 === 0) ? 0.68 : 0.32
      addStereo(t, step * 0.92,
        (lt) => pulse(hz * lt, 0.125) * Math.exp(-lt * 14) * panL,
        (lt) => pulse(hz * lt, 0.125) * Math.exp(-lt * 14) * (1 - panL),
        g)
    }

    // CH1: 25% Pulse Lead Melody
    if (isApe) {
      const m = bossMelody[s % bossMelody.length]
      if (m) {
        const hz = midiHz(m)
        add(t, step * 0.95, (lt) => {
          const vib = 1 + 0.005 * Math.sin(2 * Math.PI * 6 * lt)
          return pulse(hz * vib * lt, 0.25) * Math.min(1, lt / 0.004) * Math.exp(-lt * 7)
        }, 0.056 * duck)
      }
    } else if (inBar % 2 === 0) {
      const m = mainMelody[Math.floor(s / 2) % mainMelody.length]
      if (m) {
        const hz = midiHz(m + (isEnd ? 12 : 0))
        // Present on Title, End, and musical gaps; gentler during VO so narration stays crisp
        const baseG = highEnergy ? 0.054 : 0.024
        const panL = 0.45
        addStereo(t, step * 1.75,
          (lt) => pulse(hz * (1 + 0.004 * Math.sin(2 * Math.PI * 5.5 * lt)) * lt, 0.25) * Math.min(1, lt / 0.005) * Math.exp(-lt * 5.5) * panL,
          (lt) => pulse(hz * (1 + 0.004 * Math.sin(2 * Math.PI * 5.5 * lt)) * lt, 0.25) * Math.min(1, lt / 0.005) * Math.exp(-lt * 5.5) * (1 - panL),
          baseG * duck)
      }
    }

    // CH4: 8-Bit Percussion (Kick on 0, 8, 10; Snare on 4, 12; crisp Hi-hat on off-beats)
    if (inBar === 0 || inBar === 8 || (highEnergy && inBar === 10)) {
      add(t, 0.085, (lt) => tri((150 * Math.exp(-lt * 34) + 42) * lt) * Math.exp(-lt * 22), (highEnergy ? 0.085 : 0.052) * duck)
    }
    if (inBar === 4 || inBar === 12) {
      let hold = 0
      add(t, 0.095, (lt) => {
        if (Math.floor(lt * 9000) !== Math.floor((lt - 1 / SR) * 9000)) hold = nextNoise()
        return hold * Math.exp(-lt * 28)
      }, (highEnergy ? 0.048 : 0.026) * duck)
    }
    if (inBar % 2 === 1) {
      let hold = 0
      add(t, 0.028, (lt) => {
        if (Math.floor(lt * 14000) !== Math.floor((lt - 1 / SR) * 14000)) hold = nextNoise()
        return hold * Math.exp(-lt * 95)
      }, (highEnergy ? 0.028 : 0.015) * duck)
    }
  }

  // ---------- Procedural Retro-HUD SFX ----------
  const stomp = (t, amp = 0.20) => add(t, 0.11, (lt) => {
    const f = 140 * Math.exp(-lt * 22) + 38
    return (Math.sin(2 * Math.PI * f * lt) * 0.8 + (Math.random() * 2 - 1) * 0.2 * Math.exp(-lt * 40)) * Math.exp(-lt * 20)
  }, amp)

  const hudPing = (t, f1 = 880, f2 = 1320, amp = 0.17) => {
    add(t, 0.09, (lt) => pulse(f1 * lt, 0.25) * 0.55 * Math.exp(-lt * 28), amp)
    add(t + 0.055, 0.14, (lt) => pulse(f2 * lt, 0.25) * 0.55 * Math.exp(-lt * 18), amp * 0.9)
  }

  const click = (t, f = 1100, amp = 0.15) => add(t, 0.035, (lt) => pulse(f * lt, 0.5) * 0.5 * Math.exp(-lt * 90), amp)
  const doubleTap = (t) => { click(t, 1200, 0.17); click(t + 0.11, 1560, 0.19) }
  const swipe = (t) => add(t, 0.11, (lt) => pulse((520 + lt * 3400) * lt, 0.25) * 0.45 * Math.exp(-lt * 24), 0.13)
  const chatPop = (t) => add(t, 0.038, (lt) => Math.sin(2 * Math.PI * (680 + lt * 1200) * lt) * Math.exp(-lt * 70), 0.08)

  const buzzError = (t) => add(t, 0.26, (lt) => {
    const sq = Math.sign(Math.sin(2 * Math.PI * 135 * lt))
    return sq * Math.exp(-lt * 9) * (Math.floor(lt * 18) % 2 === 0 ? 1 : 0.35)
  }, 0.18)

  const holdRise = (t, dur = 0.72) => add(t, dur, (lt, d) => {
    const f = 320 + (lt / d) * 660
    return pulse(f * lt, 0.25) * 0.45 * (0.4 + 0.6 * (lt / d)) * Math.min(1, (d - lt) / 0.04)
  }, 0.12)

  const confirmChime = (t) => {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
      add(t + i * 0.052, 0.20, (lt) => pulse(f * lt, 0.25) * 0.5 * Math.exp(-lt * 13), 0.15)
    )
  }

  const smash = (t) => {
    add(t, 0.55, (lt) => {
      const f = 195 * Math.exp(-lt * 10) + 36
      const sub = Math.tanh(Math.sin(2 * Math.PI * f * lt) * 3.0) * Math.exp(-lt * 5.5)
      const crunch = (Math.round((Math.random() * 2 - 1) * 4) / 4) * Math.exp(-lt * 11)
      return sub * 0.75 + crunch * 0.48
    }, 0.36)
  }

  const powerUp = (t) => {
    [440, 554.37, 659.25, 880, 1108.73].forEach((f, i) =>
      add(t + i * 0.045, 0.16, (lt) => pulse(f * lt, 0.25) * 0.55 * Math.exp(-lt * 15), 0.16)
    )
  }

  // Exact SFX cues synced to video.html (134.5s timeline)
  for (let i = 0; i < 7; i++) stomp(0.35 + i * 0.14, 0.16)
  hudPing(1.5, 660, 1320, 0.18)

  for (let i = 0; i < 8; i++) chatPop(3.8 + i * 0.55)

  chatPop(10.8); hudPing(11.6, 880, 1480, 0.22)
  doubleTap(22.7); confirmChime(24.7)
  chatPop(35.2); click(36.9); click(38.8); click(40.4); click(41.8); confirmChime(43.2)
  chatPop(47.4); chatPop(48.1); hudPing(49.8, 920, 1560, 0.22)
  chatPop(57.4); chatPop(57.9); chatPop(58.4); hudPing(59.1, 780, 1180, 0.16); swipe(61.1); swipe(62.2)
  chatPop(65.1); hudPing(66.0, 520, 440, 0.20); doubleTap(69.6); buzzError(69.95); holdRise(72.1, 0.75); confirmChime(73.4)
  click(76.5); click(79.3); chatPop(80.1); hudPing(81.2, 880, 1320, 0.18)

  // Ape Mode (84.5..104.2)
  click(84.7, 740, 0.16); click(85.08, 980, 0.18); click(85.46, 1320, 0.20)
  smash(86.1); stomp(87.8, 0.18)
  hudPing(93.5, 660, 990, 0.16)
  doubleTap(96.8); powerUp(97.7)
  hudPing(100.8, 740, 1110, 0.15)

  // Arch + Safety + Withdraw + End (104.2..135.3)
  for (let i = 0; i < 7; i++) click(104.6 + i * 0.48, 900 + i * 65, 0.08)
  hudPing(116.4, 660, 880, 0.12)
  chatPop(123.8); confirmChime(125.5)
  smash(129.7); powerUp(130.3)

  const buf = Buffer.alloc(44 + N * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVE', 8)
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22)
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(N * 4, 40)
  for (let i = 0; i < N; i++) {
    const l = Math.max(-1, Math.min(1, L[i]))
    const r = Math.max(-1, Math.min(1, R[i]))
    buf.writeInt16LE(Math.round(l * 32767), 44 + i * 4)
    buf.writeInt16LE(Math.round(r * 32767), 44 + i * 4 + 2)
  }
  const bedPath = `${OUT}/bed_sfx.wav`
  writeFileSync(bedPath, buf)
  return bedPath
}

async function main() {
  const clips = []
  for (const [id, startSec, maxDur, text] of VO_SEGMENTS) {
    const mp3 = await synthVoice(id, text)
    const dur = probeDur(mp3)
    const tempo = dur > maxDur ? Math.min(1.12, dur / maxDur) : 1.0
    const effDur = dur / tempo
    console.log(`  ${id.padEnd(14)} @ ${startSec.toFixed(1).padStart(5)}s | dur ${dur.toFixed(2)}s (slot ${maxDur.toFixed(1)}s${tempo > 1 ? `, atempo ${tempo.toFixed(2)}` : ' ✓'})`)
    clips.push({ id, startSec, mp3, tempo, effDur })
  }

  const bedPath = makeChiptuneAndSfx(clips.map(c => [c.startSec, c.startSec + c.effDur]))
  console.log('wrote', bedPath)

  const inputs = ['-i', bedPath]
  const filterParts = ['[0:a]volume=1.0[bed]']
  const mixLabels = ['[bed]']

  clips.forEach((c, idx) => {
    const inIdx = idx + 1
    inputs.push('-i', c.mp3)
    const delayMs = Math.round(c.startSec * 1000)
    const tempoFilter = c.tempo > 1.005 ? `atempo=${c.tempo.toFixed(3)},` : ''
    filterParts.push(`[${inIdx}:a]${tempoFilter}aformat=sample_rates=44100:channel_layouts=stereo,volume=1.55,adelay=${delayMs}|${delayMs}[v${idx}]`)
    mixLabels.push(`[v${idx}]`)
  })

  filterParts.push(`${mixLabels.join('')}amix=inputs=${mixLabels.length}:duration=first:dropout_transition=0:normalize=0,alimiter=limit=0.92[out]`)
  execFileSync('ffmpeg', [
    '-y', '-loglevel', 'error',
    ...inputs,
    '-filter_complex', filterParts.join(';'),
    '-map', '[out]',
    '-t', String(TOTAL_SEC),
    '-ar', '44100', '-ac', '2',
    `${OUT}/mix.wav`,
  ], { stdio: 'inherit' })
  console.log('mixed -> out/mix.wav')
}

main().catch(e => { console.error(e); process.exit(1) })
