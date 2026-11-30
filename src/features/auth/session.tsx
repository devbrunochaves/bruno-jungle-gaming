import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react'
import { CancelledError, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import type { AuthResponse, Session, User } from '@/contracts'
import { api } from '@/api/endpoints'
import { guestCart, isApiError, sessionEvents, tokenStore } from '@/api/client'
import { qk } from '@/app/queryKeys'

export type AuthStatus = 'loading' | 'authenticated' | 'guest'

export interface AuthHandle {
  /** Garante a sessão restaurada (refresh) antes de decidir guardas de rota. */
  ensureUser: () => Promise<User | null>
}

/** Remove do cache tudo que é privado ou escopado ao dono anterior. */
export function clearPrivateData(queryClient: QueryClient) {
  queryClient.removeQueries({ queryKey: ['user'] })
  queryClient.removeQueries({ queryKey: ['session'] })
  queryClient.removeQueries({ queryKey: ['cart'] })
  queryClient.removeQueries({ queryKey: ['quote'] })
}

export function createAuthHandle(queryClient: QueryClient): AuthHandle {
  return {
    async ensureUser() {
      const token = tokenStore.get()
      if (!token) return null
      try {
        const fetchSession = () =>
          queryClient.fetchQuery({
            queryKey: qk.session(token),
            queryFn: ({ signal }) => api.auth.session({ signal }),
            staleTime: 60_000,
          })
        // A busca é compartilhada com o useQuery do SessionProvider; se aquele observador
        // for desmontado (StrictMode/HMR) a requisição é cancelada — basta tentar de novo.
        const session = await fetchSession().catch((e) => (e instanceof CancelledError ? fetchSession() : Promise.reject(e)))
        return session.user
      } catch (e) {
        if (isApiError(e) && e.isAuthError) {
          tokenStore.set(null)
          clearPrivateData(queryClient)
          return null
        }
        throw e
      }
    },
  }
}

export function useToken() {
  return useSyncExternalStore(tokenStore.subscribe, tokenStore.get, tokenStore.get)
}

interface SessionContextValue {
  status: AuthStatus
  user: User | null
  token: string | null
  /** Escopo do carrinho: usuário autenticado ou visitante. */
  cartScope: string
  signIn: (auth: AuthResponse) => Promise<void>
  signOut: () => Promise<void>
}

const SessionContext = createContext<SessionContextValue | null>(null)

export function SessionProvider({ children, onExpired }: { children: ReactNode; onExpired: (hadUser: boolean) => void }) {
  const queryClient = useQueryClient()
  const token = useToken()

  const sessionQuery = useQuery<Session>({
    queryKey: qk.session(token),
    queryFn: ({ signal }) => api.auth.session({ signal }),
    enabled: !!token,
    staleTime: 60_000,
    refetchInterval: 60_000,
    retry: (count, err) => isApiError(err) && err.isTransient && count < 2,
  })

  // Expiração detectada por qualquer requisição autenticada.
  useEffect(() => {
    return sessionEvents.onExpired(() => {
      const hadUser = !!tokenStore.get()
      tokenStore.set(null)
      clearPrivateData(queryClient)
      onExpired(hadUser)
    })
  }, [queryClient, onExpired])

  const signIn = useCallback(
    async (auth: AuthResponse) => {
      const guestId = guestCart.id()
      clearPrivateData(queryClient)
      queryClient.setQueryData(qk.session(auth.token), auth.session)
      tokenStore.set(auth.token)
      // Preserva os itens do visitante no carrinho do usuário.
      try {
        const merged = await api.cart.merge(guestId)
        queryClient.setQueryData(qk.cart(auth.session.user.id), merged)
        guestCart.rotate()
      } catch {
        /* o carrinho é recarregado normalmente */
      }
    },
    [queryClient],
  )

  const signOut = useCallback(async () => {
    try {
      await api.auth.logout()
    } catch {
      /* logout local mesmo se a API falhar */
    }
    tokenStore.set(null)
    clearPrivateData(queryClient)
  }, [queryClient])

  const value = useMemo<SessionContextValue>(() => {
    const user = token ? (sessionQuery.data?.user ?? null) : null
    const status: AuthStatus = !token ? 'guest' : user ? 'authenticated' : sessionQuery.isError ? 'guest' : 'loading'
    return { status, user, token, cartScope: user ? user.id : `guest:${guestCart.id()}`, signIn, signOut }
  }, [token, sessionQuery.data, sessionQuery.isError, signIn, signOut])

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession() {
  const ctx = useContext(SessionContext)
  if (!ctx) throw new Error('useSession fora do SessionProvider')
  return ctx
}
