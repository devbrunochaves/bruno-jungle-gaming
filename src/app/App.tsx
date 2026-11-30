import { useCallback } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import { Toaster, toast } from 'sonner'
import { AnnouncerProvider } from '@/components/announcer'
import { SessionProvider } from '@/features/auth/session'
import { RealtimeProvider } from '@/features/realtime/RealtimeProvider'
import { PRIVATE_PATHS, queryClient, router } from './router'

function Providers() {
  const onExpired = useCallback((hadUser: boolean) => {
    if (!hadUser) return
    const { pathname, href } = router.state.location
    toast.warning('Sua sessão expirou. Entre novamente para continuar.')
    if (PRIVATE_PATHS.some((p) => pathname.startsWith(p))) {
      // Preserva o contexto: após o login o usuário volta exatamente para onde estava.
      router.navigate({ to: '/login', search: { redirect: href, reason: 'expired' } })
    } else {
      router.invalidate()
    }
  }, [])

  return (
    <SessionProvider onExpired={onExpired}>
      <RealtimeProvider>
        <RouterProvider router={router} />
      </RealtimeProvider>
    </SessionProvider>
  )
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AnnouncerProvider>
        <Providers />
        <Toaster
          theme="dark"
          position="bottom-right"
          closeButton
          toastOptions={{ classNames: { toast: '!bg-card !border-border-soft !text-foreground !font-mono', description: '!text-muted-foreground' } }}
        />
      </AnnouncerProvider>
    </QueryClientProvider>
  )
}
