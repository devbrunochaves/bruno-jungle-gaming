import { ws, type WebSocketHandlerConnection } from 'msw'
import { toSocketIo } from '@mswjs/socket.io-binding'
import type { RealtimeEvent } from '@/contracts'
import { uid } from '@/lib/ids'
import { db } from './db'
import { MOCK_SOCKET_URL } from '@/contracts'

/**
 * Servidor Socket.IO simulado.
 *
 * Transporte: o `socket.io-client` real abre um WebSocket (transports: ['websocket']);
 * o MSW intercepta a conexão (`ws.link`) e o `@mswjs/socket.io-binding` codifica/decodifica
 * os pacotes Engine.IO/Socket.IO. O polling HTTP não é suportado pelo binding.
 *
 * Os eventos são emitidos pelo próprio mock quando o estado muda (preço/estoque/pedido),
 * nunca pela UI.
 */

interface Conn {
  id: string
  userId: string | null
  connection: WebSocketHandlerConnection
  io: ReturnType<typeof toSocketIo>
  pingTimer: ReturnType<typeof setInterval>
}

const connections = new Map<string, Conn>()
let blockedUntil = 0
const recentEvents: RealtimeEvent[] = []

/**
 * O MSW remove o prefixo `/socket.io/` do caminho e ignora a query string ao casar
 * URLs de WebSocket. Para não interceptar outros WebSockets da mesma origem (ex.: HMR
 * do Vite), o Socket.IO simulado vive num host dedicado.
 */
export const socketLink = ws.link(`${MOCK_SOCKET_URL.replace(/^http/, 'ws')}/`)

function userIdFromToken(token: string | null): string | null {
  if (!token) return null
  const session = db().sessions.find((s) => s.token === token && s.expiresAt > Date.now())
  return session?.userId ?? null
}

export const realtimeHandler = socketLink.addEventListener('connection', (connection) => {
  if (Date.now() < blockedUntil) {
    // Simula servidor fora do ar: aceita o transporte mas nunca responde ao handshake.
    // O cliente estoura o `timeout` de conexão e agenda nova tentativa (backoff).
    return
  }
  const url = new URL(connection.client.url)
  const token = url.searchParams.get('token')
  const id = uid('conn')
  const io = toSocketIo(connection)
  // Engine.IO exige pings do servidor (pingInterval=25s); sem eles o cliente desconecta.
  const pingTimer = setInterval(() => {
    try {
      connection.client.send('2')
    } catch {
      /* conexão encerrada */
    }
  }, 20_000)

  connections.set(id, { id, userId: userIdFromToken(token), connection, io, pingTimer })

  connection.client.addEventListener('close', () => {
    clearInterval(pingTimer)
    connections.delete(id)
  })
})

function deliver(event: RealtimeEvent) {
  for (const conn of connections.values()) {
    if (event.userId !== null && event.userId !== conn.userId) continue
    try {
      conn.io.client.emit(event.type, event)
    } catch {
      /* ignora conexões encerradas */
    }
  }
}

export function publish<E extends RealtimeEvent>(event: Omit<E, 'id' | 'occurredAt'>): E {
  const full = { ...event, id: uid('evt'), occurredAt: new Date().toISOString() } as E
  recentEvents.push(full)
  if (recentEvents.length > 50) recentEvents.shift()
  // Entrega assíncrona: o evento chega depois da resposta REST que o originou.
  setTimeout(() => deliver(full), 30)
  return full
}

/** Reenvia o último evento (mesmo id) — cenário de duplicata. */
export function replayLastEvent(type?: RealtimeEvent['type']): RealtimeEvent | null {
  const ev = [...recentEvents].reverse().find((e) => !type || e.type === type)
  if (ev) deliver(ev)
  return ev ?? null
}

/** Envia um evento antigo (versão inferior à atual, id novo) — cenário de evento obsoleto. */
export function sendStaleEvent(type?: RealtimeEvent['type']): RealtimeEvent | null {
  const ev = [...recentEvents].reverse().find((e) => !type || e.type === type)
  if (!ev) return null
  const stale = { ...ev, id: uid('evt'), version: Math.max(0, ev.version - 1) } as RealtimeEvent
  deliver(stale)
  return stale
}

/** Derruba todas as conexões (o cliente reconecta automaticamente após `downtimeMs`). */
export function dropConnections(downtimeMs = 0): number {
  blockedUntil = Date.now() + downtimeMs
  const n = connections.size
  for (const conn of connections.values()) {
    try {
      conn.connection.client.close()
    } catch {
      /* noop */
    }
  }
  return n
}

export function connectionCount() {
  return connections.size
}
