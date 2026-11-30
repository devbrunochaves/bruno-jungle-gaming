import type { ReactNode } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { IconClose } from '@/components/icons'
import { HomeContent } from '@/routes/index'
import { cn } from '@/lib/utils'

/**
 * Login/Cadastro como modal sobre a página do mercado (frames Desktop / Login e Cadastro);
 * no mobile ocupa a tela inteira (frames Mobile / Login e Cadastro).
 * As rotas /login e /register continuam acessíveis diretamente e preservam ?redirect.
 */
export function AuthLayout({ active, description, children, redirect, closeTo }: { active: 'login' | 'register'; description: string; children: ReactNode; redirect?: string; closeTo: string }) {
  const navigate = useNavigate()
  const tab = (to: '/login' | '/register', label: string, current: boolean) => (
    <Link
      to={to}
      search={to === '/login' ? { redirect, reason: undefined } : { redirect }}
      replace
      aria-current={current ? 'page' : undefined}
      className={cn('text-[20px] font-bold', current ? 'text-accent' : 'text-foreground hover:text-accent')}
    >
      {label}
    </Link>
  )
  return (
    <>
      <div aria-hidden="true" inert className="max-md:hidden">
        <HomeContent search={{}} />
      </div>
      <DialogPrimitive.Root open onOpenChange={(open) => !open && navigate({ to: closeTo })}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink/60 max-md:bg-ink" />
          <DialogPrimitive.Content
            aria-describedby="auth-desc"
            onOpenAutoFocus={(e) => {
              // Foco inicial no primeiro campo do formulário (e não no botão de fechar).
              const first = (e.currentTarget as HTMLElement | null)?.querySelector<HTMLInputElement>('form input')
              if (first) {
                e.preventDefault()
                first.focus()
              }
            }}
            className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-ink outline-none md:inset-auto md:top-1/2 md:left-1/2 md:max-h-[92dvh] md:w-[500px] md:-translate-x-1/2 md:-translate-y-1/2 md:bg-card"
          >
            <DialogPrimitive.Close className="absolute top-4 right-4 grid size-9 place-items-center rounded text-accent hover:bg-surface-dark" aria-label="Fechar">
              <IconClose width={22} height={22} />
            </DialogPrimitive.Close>
            <div className="flex flex-1 flex-col items-center gap-6 px-6 pt-16 pb-10 md:px-20 md:pt-12 md:pb-10">
              <p aria-hidden="true" className="mb-10 text-[34px] font-bold tracking-[0.06em] md:hidden">
                KURIO
              </p>
              <DialogPrimitive.Title asChild>
                <nav aria-label="Acesso à conta" className="flex items-center gap-2">
                  {tab('/login', 'Entrar', active === 'login')}
                  <span aria-hidden="true" className="h-6 w-px bg-primary" />
                  {tab('/register', 'Criar conta', active === 'register')}
                </nav>
              </DialogPrimitive.Title>
              <DialogPrimitive.Description id="auth-desc" className="text-center text-[14px] leading-4">
                {description}
              </DialogPrimitive.Description>
              <div className="flex w-full flex-col gap-5">{children}</div>
            </div>
            <div aria-hidden="true" className="h-2.5 bg-primary max-md:hidden" />
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </>
  )
}

const GoogleMark = () => (
  <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
)
const FacebookMark = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#3b5998" d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.87.25-1.46 1.5-1.46h1.55V4.45A20 20 0 0 0 14.3 4.3c-2.24 0-3.78 1.37-3.78 3.88v2.32H8v3h2.52V21h2.98Z" />
  </svg>
)

export function SocialButtons() {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3 text-[14px]">
        <span className="h-px flex-1 bg-border-soft" />
        Ou continue com
        <span className="h-px flex-1 bg-border-soft" />
      </div>
      {[
        ['Google', <GoogleMark key="g" />],
        ['Facebook', <FacebookMark key="f" />],
      ].map(([p, mark]) => (
        <button
          key={p as string}
          type="button"
          aria-disabled="true"
          title="Login social indisponível nesta demonstração"
          className="flex h-10 cursor-not-allowed items-center justify-center gap-3 rounded-[2px] border border-border-soft text-[14px] text-muted-foreground"
        >
          {mark}
          Continuar com {p as string}
          <span className="sr-only"> (indisponível nesta demonstração)</span>
        </button>
      ))}
    </div>
  )
}
