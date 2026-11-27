// The slice of the Telegram Bot API we use, in webhook mode. Bot only: no user-account
// sessions. People forward or paste CAs to the bot, or add it to groups they admin.
import type { Env } from './env'

export interface TgUser { id: number; username?: string; first_name?: string }
export interface TgChat { id: number; type: 'private' | 'group' | 'supergroup' | 'channel'; title?: string }
export interface TgMessage {
  message_id: number
  from?: TgUser
  chat: TgChat
  text?: string
  caption?: string
  forward_origin?: { type: string; chat?: { title?: string }; sender_chat?: { title?: string }; sender_user?: { username?: string } }
}
export interface TgUpdate { update_id: number; message?: TgMessage; channel_post?: TgMessage }

export interface LinkButton { text: string; url: string }

/** Group creator or admin. With no bot token (local dev) everyone counts. */
export async function isGroupAdmin(env: Env, chatId: number, userId: number): Promise<boolean> {
  if (!env.TG_BOT_TOKEN) return true
  const res = await fetch(`https://api.telegram.org/bot${env.TG_BOT_TOKEN}/getChatMember?chat_id=${chatId}&user_id=${userId}`)
  const j = (await res.json().catch(() => null)) as { result?: { status?: string } } | null
  return j?.result?.status === 'creator' || j?.result?.status === 'administrator'
}

export async function reply(env: Env, chatId: number, body: string, button?: LinkButton): Promise<void> {
  env.outbox?.push(button ? `${body}\n[${button.text}](${button.url})` : body)
  if (!env.TG_BOT_TOKEN) {
    console.log(`[bot, no token] ${chatId}: ${body}`)
    return
  }
  // An https link opens inside Telegram as a Mini App; anything else is a plain link.
  const key = button?.url.startsWith('https://') ? { text: button.text, web_app: { url: button.url } } : button
  const res = await fetch(`https://api.telegram.org/bot${env.TG_BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text: body,
      link_preview_options: { is_disabled: true },
      reply_markup: key ? { inline_keyboard: [[key]] } : undefined,
    }),
  })
  if (!res.ok) console.error('sendMessage', res.status, (await res.text()).slice(0, 200))
}

export const textOf = (m: TgMessage) => m.text ?? m.caption ?? ''

export const displayName = (u: TgUser) => (u.username ? '@' + u.username : u.first_name ?? String(u.id))

/** Where a CA was seen: the forwarded channel or user, else this chat. */
export function seenIn(m: TgMessage): string {
  const o = m.forward_origin
  if (o?.chat?.title) return o.chat.title
  if (o?.sender_chat?.title) return o.sender_chat.title
  if (o?.sender_user?.username) return '@' + o.sender_user.username
  return m.chat.type === 'private' ? 'you' : m.chat.title ?? 'group'
}

/** One-off after a deploy: point Telegram at this worker and register the command menus.
 *  Runs inside the worker, so the bot token never leaves it. */
export async function setupBot(env: Env, base: string) {
  const call = async (method: string, body: unknown = {}) => {
    const r = await fetch(`https://api.telegram.org/bot${env.TG_BOT_TOKEN}/${method}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    })
    const j = (await r.json()) as { ok: boolean; result?: unknown; description?: string }
    return j.ok ? j.result : { error: j.description }
  }
  const webhook = await call('setWebhook', {
    url: `${base}/tg/webhook`, secret_token: env.TG_WEBHOOK_SECRET,
    allowed_updates: ['message', 'channel_post'], drop_pending_updates: true,
  })
  const dm = await call('setMyCommands', {
    scope: { type: 'all_private_chats' },
    commands: [
      { command: 'start', description: 'How CAScope works' },
      { command: 'pair', description: 'Pair your G2: /pair 123456' },
      { command: 'track', description: 'Track a TON wallet: /track <addr> [label]' },
      { command: 'tracks', description: 'List tracked TON wallets' },
      { command: 'untrack', description: 'Stop tracking a wallet' },
      { command: 'wallet', description: 'Glasses buy wallet and Gram Wallet top-up' },
      { command: 'withdraw', description: 'Send the buy wallet balance back' },
    ],
  })
  const groups = await call('setMyCommands', {
    scope: { type: 'all_group_chats' },
    commands: [
      { command: 'watch', description: 'Send CAs posted here to your glasses' },
      { command: 'unwatch', description: 'Stop sending this group to your glasses' },
    ],
  })
  const me = (await call('getMe')) as { username?: string }
  return { webhook, dm, groups, bot: me?.username ?? me }
}
