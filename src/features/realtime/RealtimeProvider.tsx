import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { Socket } from 'socket.io-client'
import type { NftUpdatedEvent, OrderUpdatedEvent } from '@/contracts'
import { MOCK_SOCKET_URL } from '@/contracts'
import { useSession } from '@/features/auth/session'
import { useAnnouncer } from '@/components/announcer'
import { applyRealtimeEvent, type ApplyResult } from './apply'
import { mocksReady } from '@/lib/mockReady'

export type ConnectionState = 'connecting' | 'connected' | 'disconnected'

const RealtimeContext = createContext<{ state: ConnectionState; lastResult: ApplyResult | null }>({ state: 'connecting', lastResult: null })

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || MOCK_SOCKET_URL

/**
 * Uma conexão Socket.IO por sessão. Trocar de usuário/logout encerra a conexão
 * anterior e remove todos os listeners, de modo que eventos de uma sessão
 * antiga não alcançam a nova.
 */
export function RealtimeProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const { status, token, user, cartScope } = useSession()
  const announce = useAnnouncer()
  const [state, setState] = useState<ConnectionState>('connecting')
  const [lastResult, setLastResult] = useState<ApplyResult | null>(null)
  const ctxRef = useRef({ userId: user?.id ?? null, cartScope, announce })
  ctxRef.current = { userId: user?.id ?? null, cartScope, announce }

  const userId = user?.id ?? null

  const [ready, setReady] = useState(false)
  useEffect(() => {
    mocksReady.then(() => setReady(true))
  }, [])

  useEffect(() => {
    if (status === 'loading' || !ready) return
    let socket: Socket | null = null
    let cancelled = false
    // socket.io-client é carregado sob demanda (fora do bundle inicial).
    import('socket.io-client').then(({ io }) => {
      if (cancelled) return
      const s = io(SOCKET_URL, {
        path: '/socket.io',
        transports: ['websocket'],
        query: token ? { token } : {},
        reconnectionDelay: 500,
        reconnectionDelayMax: 3000,
        // Tempo máximo do handshake: sem resposta, conta como falha e tenta de novo.
        timeout: 2500,
      })
      socket = s
      let connectedBefore = false
      let disconnectedNotice = false

      const reconcile = () => {
        // Após reconexão, o REST é a fonte da verdade para os recursos ativos.
        queryClient.invalidateQueries({ queryKey: ['nfts'] })
        queryClient.invalidateQueries({ queryKey: ['cart'] })
        queryClient.invalidateQueries({ queryKey: ['quote'] })
        if (ctxRef.current.userId) queryClient.invalidateQueries({ queryKey: ['user', ctxRef.current.userId, 'orders'] })
      }

      s.on('connect', () => {
        setState('connected')
        // Também na primeira conexão: um evento emitido entre o carregamento via REST
        // e o handshake do socket não teria chegado. As respostas mais antigas que um
        // evento já aplicado são descartadas pela checagem de versão das queries.
        reconcile()
        if (connectedBefore && disconnectedNotice) ctxRef.current.announce('Conexão em tempo real restabelecida.')
        connectedBefore = true
        disconnectedNotice = false
      })
      s.on('disconnect', () => {
        setState('disconnected')
        disconnectedNotice = true
      })
      s.on('connect_error', () => setState('disconnected'))
      s.on('nft.updated', (event: NftUpdatedEvent) => setLastResult(applyRealtimeEvent(queryClient, event, ctxRef.current)))
      s.on('order.updated', (event: OrderUpdatedEvent) => setLastResult(applyRealtimeEvent(queryClient, event, ctxRef.current)))
    })

    return () => {
      cancelled = true
      socket?.removeAllListeners()
      socket?.disconnect()
    }
  }, [queryClient, status, token, userId, ready])

  return <RealtimeContext.Provider value={{ state, lastResult }}>{children}</RealtimeContext.Provider>
}

export function useRealtime() {
  return useContext(RealtimeContext)
}
