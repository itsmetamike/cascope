// Directory: the one global object. Pairing codes, Telegram user -> device, group -> watching
// devices, and top-up link tokens.
import { DurableObject } from 'cloudflare:workers'
import type { Env } from './env'

const CODE_TTL_MS = 15 * 60_000
interface PairCode { deviceId: string; expires: number }

const randomHex = (bytes: number) =>
  [...crypto.getRandomValues(new Uint8Array(bytes))].map(b => b.toString(16).padStart(2, '0')).join('')

export class Directory extends DurableObject<Env> {
  private get kv() { return this.ctx.storage }

  async issueCode(deviceId: string): Promise<string> {
    const old = await this.kv.get<string>(`code-of:${deviceId}`) // a new code retires the last one
    if (old) await this.kv.delete(`code:${old}`)
    for (let i = 0; i < 20; i++) {
      const code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000))
      const existing = await this.kv.get<PairCode>(`code:${code}`)
      if (!existing || existing.expires < Date.now()) {
        await this.kv.put(`code:${code}`, { deviceId, expires: Date.now() + CODE_TTL_MS } satisfies PairCode)
        await this.kv.put(`code-of:${deviceId}`, code)
        return code
      }
    }
    throw new Error('could not issue a pairing code')
  }

  /** One-shot: a code pairs once, then it is gone. */
  async redeemCode(code: string, tgUserId: number): Promise<string | null> {
    const rec = await this.kv.get<PairCode>(`code:${code}`)
    if (!rec) return null
    await this.kv.delete(`code:${code}`)
    await this.kv.delete(`code-of:${rec.deviceId}`)
    if (rec.expires < Date.now()) return null
    await this.kv.put(`user:${tgUserId}`, rec.deviceId)
    return rec.deviceId
  }

  async deviceOf(tgUserId: number): Promise<string | null> {
    return (await this.kv.get<string>(`user:${tgUserId}`)) ?? null
  }

  async watchers(chatId: number): Promise<string[]> {
    return (await this.kv.get<string[]>(`group:${chatId}`)) ?? []
  }

  async setWatching(chatId: number, deviceId: string, on: boolean): Promise<void> {
    const rest = (await this.watchers(chatId)).filter(d => d !== deviceId)
    await this.kv.put(`group:${chatId}`, on ? [...rest, deviceId] : rest)
  }

  // Top-up links carry this token, never the device id (the device id opens the glasses socket).
  async topupToken(deviceId: string): Promise<string> {
    const existing = await this.kv.get<string>(`topup-of:${deviceId}`)
    if (existing) return existing
    const token = randomHex(16)
    await this.kv.put({ [`topup:${token}`]: deviceId, [`topup-of:${deviceId}`]: token })
    return token
  }

  async deviceOfToken(token: string): Promise<string | null> {
    if (!/^[0-9a-f]{32}$/.test(token)) return null
    return (await this.kv.get<string>(`topup:${token}`)) ?? null
  }
}
