import { createRouter } from '@tanstack/react-router'
import { routeTree } from '@/routeTree.gen'
import { createQueryClient } from './queryClient'
import { createAuthHandle } from '@/features/auth/session'
import { NotFound } from '@/components/layout/NotFound'
import { ErrorState } from '@/components/layout/ErrorState'

export const queryClient = createQueryClient()
export const auth = createAuthHandle(queryClient)

export const router = createRouter({
  routeTree,
  context: { queryClient, auth },
  defaultPreload: 'intent',
  // O cache do TanStack Query decide a validade dos dados; o loader só garante o fetch.
  defaultPreloadStaleTime: 0,
  scrollRestoration: true,
  defaultNotFoundComponent: () => <NotFound />,
  defaultErrorComponent: ({ error, reset }) => <ErrorState className="container-page mt-10" error={error} title="Algo deu errado" onRetry={() => (reset(), router.invalidate())} />,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

/** Rotas que exigem autenticação (usadas no tratamento de expiração de sessão). */
export const PRIVATE_PATHS = ['/checkout', '/orders', '/account']
