// Backend connection with reconnect. Pings every 20 s (answered by the runtime without waking
// the Durable Object); 60 s of silence means a dead socket, e.g. after the phone slept.
import type { ClientMsg, ServerMsg } from '@hu/shared/protocol'

const PING_MS = 20_000
const SILENT_MS = 60_000

export function connect(url: string, onMessage: (m: ServerMsg) => void, events: { log: (s: string) => void; onDrop: () => void }) {
  let ws: WebSocket | null = null
  let backoff = 500
  let lastHeard = Date.now()

  const open = () => {
    ws = new WebSocket(url)
    ws.onopen = () => { backoff = 500; events.log('ws open') }
    ws.onclose = () => {
      events.log(`ws closed, retry in ${backoff}ms`)
      events.onDrop()
      setTimeout(open, backoff)
      backoff = Math.min(backoff * 2, 15_000)
    }
    ws.onmessage = e => {
      lastHeard = Date.now()
      try { onMessage(JSON.parse(e.data)) } catch (err) { events.log(`bad message ${String(err)}`) }
    }
  }

  /** False when the socket is down and the message was not sent. */
  const send = (m: ClientMsg): boolean => {
    if (ws?.readyState !== WebSocket.OPEN) return false
    ws.send(JSON.stringify(m))
    return true
  }

  setInterval(() => {
    if (ws?.readyState === WebSocket.OPEN && Date.now() - lastHeard > SILENT_MS) {
      events.log('socket silent 60s, reconnecting')
      lastHeard = Date.now()
      ws.close()
    }
    send({ type: 'ping' })
  }, PING_MS)

  open()
  return { send }
}
