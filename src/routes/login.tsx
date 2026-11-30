import { createFileRoute, Link, redirect, useNavigate } from '@tanstack/react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { api } from '@/api/endpoints'
import { useSession } from '@/features/auth/session'
import { loginSchema, type LoginValues } from '@/features/auth/schemas'
import { AuthLayout, SocialButtons } from '@/features/auth/AuthLayout'
import { Field, FormError } from '@/components/form/Field'
import { Button } from '@/components/ui/button'
import { applyApiErrors, closeTarget, safeRedirect } from '@/lib/forms'
import { SoonLink } from '@/components/layout/SoonLink'

export const Route = createFileRoute('/login')({
  validateSearch: (raw: Record<string, unknown>): { redirect?: string; reason?: 'expired' } => ({
    redirect: typeof raw.redirect === 'string' ? raw.redirect : undefined,
    reason: raw.reason === 'expired' ? 'expired' : undefined,
  }),
  beforeLoad: async ({ context, search }) => {
    const user = await context.auth.ensureUser().catch(() => null)
    if (user) throw redirect({ to: safeRedirect(search.redirect) })
  },
  head: () => ({ meta: [{ title: 'Entrar — Kurio' }] }),
  component: LoginPage,
})

function LoginPage() {
  const search = Route.useSearch()
  const navigate = useNavigate()
  const { signIn } = useSession()
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm<LoginValues>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } })

  const mutation = useMutation({
    mutationFn: api.auth.login,
    onSuccess: async (auth) => {
      await signIn(auth)
      toast.success(`Bem-vindo(a), ${auth.session.user.displayName}!`)
      navigate({ to: safeRedirect(search.redirect), replace: true })
    },
    onError: (err) => setFormError(applyApiErrors(err, form.setError)),
  })

  return (
    <AuthLayout active="login" description="Entre para gerenciar sua carteira, coleção e perfil de criador." redirect={search.redirect} closeTo={closeTarget(search.redirect)}>
      {search.reason === 'expired' && (
        <p role="status" className="rounded-md border border-border-soft bg-surface-dark px-4 py-3 text-[14px]">
          Sua sessão expirou. Entre novamente para continuar de onde parou.
        </p>
      )}
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={form.handleSubmit((values) => {
          setFormError(null)
          mutation.mutate(values)
        })}
      >
        <FormError message={formError} />
        <Field hideLabel label="E-mail" type="email" autoComplete="email" placeholder="contato@email.com" required registration={form.register('email')} error={form.formState.errors.email} />
        <Field hideLabel label="Senha" type="password" autoComplete="current-password" placeholder="Senha" required registration={form.register('password')} error={form.formState.errors.password} />
        <SoonLink className="-mt-2 self-end text-[14px] text-accent">Esqueceu a senha?</SoonLink>
        <Button type="submit" size="lg" className="w-full" disabled={mutation.isPending}>
          {mutation.isPending ? 'Entrando…' : 'Entrar'}
        </Button>
      </form>
      <SocialButtons />
      <p className="text-center text-[14px]">
        Novo na Kurio?{' '}
        <Link to="/register" search={{ redirect: search.redirect }} replace className="text-accent hover:underline">
          Crie uma conta
        </Link>
      </p>
    </AuthLayout>
  )
}
