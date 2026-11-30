import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'

/**
 * Layout sem caminho que protege as rotas privadas (checkout, pedidos, conta).
 * Restaura a sessão após refresh antes de decidir; sem sessão → /login?redirect=<destino>.
 */
export const Route = createFileRoute('/_auth')({
  beforeLoad: async ({ context, location }) => {
    const user = await context.auth.ensureUser()
    if (!user) throw redirect({ to: '/login', search: { redirect: location.href, reason: undefined } })
    return { user }
  },
  component: () => <Outlet />,
})
