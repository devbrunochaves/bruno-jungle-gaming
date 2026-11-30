import { createRootRouteWithContext, Outlet, HeadContent, useRouterState } from '@tanstack/react-router'
import type { QueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'

// Painel de simulação carregado sob demanda (fora do bundle inicial).
const MockPanel = lazy(() => import('@/components/layout/MockPanel').then((m) => ({ default: m.MockPanel })))
import type { AuthHandle } from '@/features/auth/session'
import { Header, MobileTabBar } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { NotFound } from '@/components/layout/NotFound'
import { lazy, Suspense } from 'react'
import { ConnectionBanner } from '@/components/layout/ConnectionBanner'

interface RouterContext {
  queryClient: QueryClient
  auth: AuthHandle
}

/** Move o foco para o conteúdo principal a cada navegação (anúncio para leitores de tela). */
function RouteFocus() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    document.getElementById('conteudo')?.focus({ preventScroll: true })
  }, [pathname])
  return null
}

export const Route = createRootRouteWithContext<RouterContext>()({
  head: () => ({
    meta: [{ title: 'Kurio — Marketplace de NFTs' }],
  }),
  component: RootLayout,
  notFoundComponent: () => <NotFound />,
})

function RootLayout() {
  return (
    <>
      <HeadContent />
      <RouteFocus />
      <Header />
      <ConnectionBanner />
      <main id="conteudo" tabIndex={-1} className="min-h-[100dvh] outline-none">
        <Outlet />
      </main>
      <Footer />
      <MobileTabBar />
      {import.meta.env.VITE_SHOW_MOCK_PANEL !== 'false' && import.meta.env.VITE_ENABLE_MOCKS !== 'false' && (
        <Suspense fallback={null}>
          <MockPanel />
        </Suspense>
      )}
    </>
  )
}
