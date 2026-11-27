// Telegram bot: commands plus CA routing.
//   DM:    /start, /pair <code>, /wallet (/topup), /withdraw [address],
//          /track <wallet> [label], /tracks, /untrack <wallet|label|all>, or any text with a CA
//          (/ape [on|off] is an undocumented backup for the hidden ape mode gesture)
//   group: /watch, /unwatch (by a paired user), then any CA posted there reaches their glasses
import { findCAs, fmtGram, shortAddr } from '@hu/shared'
import { deviceHub, directory, publicUrl, type Env } from './env'
import { reply, isGroupAdmin, textOf, displayName, seenIn, type TgMessage, type TgUpdate } from './telegram'

const MAX_CAS_PER_MESSAGE = 3
const NOT_PAIRED = 'Not paired yet. Open CAScope on your G2 and send /pair <code>.'
const START = 'CAScope puts any contract address on your Even G2.\n\n1. Open the app on your glasses\n2. Send /pair <code> shown there\n3. Forward or paste a CA here, add me to a group you admin and send /watch, or /track <wallet> [label] to follow a TON trader'

export async function handleUpdate(env: Env, update: TgUpdate): Promise<void> {
  const m = update.message ?? update.channel_post
  if (!m) return
  const text = textOf(m).trim()
  const handled = m.chat.type === 'private' ? await dmCommand(env, m, text) : await groupCommand(env, m, text)
  if (!handled) await routeCAs(env, m, text)
}

async function dmCommand(env: Env, m: TgMessage, text: string): Promise<boolean> {
  const from = m.from
  if (!from) return false
  const chat = m.chat.id
  const dir = directory(env)

  if (/^\/start\b/.test(text)) return reply(env, chat, START).then(() => true)

  const pair = text.match(/^\/pair\s+(\d{6})\b/)
  if (pair) {
    const deviceId = await dir.redeemCode(pair[1], from.id)
    if (!deviceId) return reply(env, chat, 'That code is unknown or expired. Reopen the app for a fresh one.').then(() => true)
    await deviceHub(env, deviceId).markPaired(displayName(from))
    await reply(env, chat, 'Paired ✓\nForward or paste a CA here, or add me to a group you admin and send /watch.\nFund your glasses from Gram Wallet: /wallet')
    return true
  }

  const ape = text.match(/^\/ape\b\s*(on|off)?/i)
  if (ape) {
    const deviceId = await dir.deviceOf(from.id)
    if (!deviceId) return reply(env, chat, NOT_PAIRED).then(() => true)
    const on = await deviceHub(env, deviceId).setApe(ape[1] ? ape[1].toLowerCase() === 'on' : undefined)
    await reply(env, chat, on ? 'Ape mode on. The monster rides your cards.' : 'Ape mode off. Plain charts.')
    return true
  }

  const track = text.match(/^\/(tracks|track|untrack)\b(?:\s+([\s\S]+))?$/i)
  if (track) {
    const deviceId = await dir.deviceOf(from.id)
    if (!deviceId) return reply(env, chat, NOT_PAIRED).then(() => true)
    const hub = deviceHub(env, deviceId)
    const cmd = track[1].toLowerCase()
    const arg = (track[2] ?? '').trim()
    if (cmd === 'tracks' || (cmd === 'track' && !arg)) {
      const list = await hub.listTracked()
      if (list.length === 0) {
        return reply(env, chat, 'Not tracking any wallets yet.\nSend /track <TON wallet> [label] to get buys & sells on your glasses (up to 3 wallets).').then(() => true)
      }
      const lines = list.map((w, i) => `${i + 1}. ${w.label} (${shortAddr(w.address)})`).join('\n')
      return reply(env, chat, `Tracked wallets (${list.length}/3):\n${lines}\n\nRemove with /untrack <label or address>`).then(() => true)
    }
    if (cmd === 'untrack') {
      if (!arg) return reply(env, chat, 'Usage: /untrack <label, address, or all>').then(() => true)
      return reply(env, chat, await hub.untrackWallet(arg)).then(() => true)
    }
    const [addr, ...rest] = arg.split(/\s+/)
    return reply(env, chat, await hub.trackWallet(addr, rest.join(' ') || undefined)).then(() => true)
  }

  const wallet = text.match(/^\/(wallet|topup|withdraw)\b\s*(\S+)?/)
  if (wallet) {
    const deviceId = await dir.deviceOf(from.id)
    if (!deviceId) return reply(env, chat, NOT_PAIRED).then(() => true)
    const hub = deviceHub(env, deviceId)
    if (wallet[1] === 'withdraw') return reply(env, chat, await hub.withdraw(wallet[2])).then(() => true)
    const w = await hub.wallet()
    if (!w) return reply(env, chat, 'No buy wallet on this server (DRY RUN mode).').then(() => true)
    const token = await dir.topupToken(deviceId)
    const back = w.funder ? ` to ${shortAddr(w.funder)}` : ''
    await reply(
      env, chat,
      `Glasses buy wallet (TON testnet)\n${w.address}\nBalance: ${fmtGram(w.balance)} GRAM\n\nThe glasses can only spend what's in here. Top up once from Gram Wallet; /withdraw sends the rest back${back}.`,
      { text: 'Top up from Gram Wallet', url: `${publicUrl(env)}/topup?t=${token}` },
    )
    return true
  }
  return false
}

async function groupCommand(env: Env, m: TgMessage, text: string): Promise<boolean> {
  const cmd = text.match(/^\/(watch|unwatch)\b/)
  if (!cmd || !m.from) return false
  const deviceId = await directory(env).deviceOf(m.from.id)
  if (!deviceId) return reply(env, m.chat.id, 'DM me first to pair your glasses.').then(() => true)
  if (!(await isGroupAdmin(env, m.chat.id, m.from.id))) return reply(env, m.chat.id, 'Only group admins can /watch a group.').then(() => true)
  await directory(env).setWatching(m.chat.id, deviceId, cmd[1] === 'watch')
  await reply(env, m.chat.id, cmd[1] === 'watch' ? 'Watching this group. Token calls go straight to your glasses.' : 'Stopped watching this group.')
  return true
}

async function routeCAs(env: Env, m: TgMessage, text: string): Promise<void> {
  const cas = findCAs(text, MAX_CAS_PER_MESSAGE)
  if (cas.length === 0) return
  const dm = m.chat.type === 'private'
  const dir = directory(env)
  let targets: string[]
  if (dm) {
    const own = m.from ? await dir.deviceOf(m.from.id) : null
    if (!own) return reply(env, m.chat.id, NOT_PAIRED)
    targets = [own]
  } else {
    targets = await dir.watchers(m.chat.id)
  }
  const where = seenIn(m)
  for (const deviceId of targets) {
    for (const ca of cas) {
      const r = await deviceHub(env, deviceId).addSighting(ca, where)
      if (dm) await reply(env, m.chat.id, `→ glasses: ${r.symbol} · ${r.flags ? `${r.flags} flags` : 'no flags'}`)
    }
  }
}
