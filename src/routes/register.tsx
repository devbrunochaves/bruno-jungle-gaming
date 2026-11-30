import { createFileRoute, Link, redirect, useNavigate } from '@tanstack/react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { api } from '@/api/endpoints'
import { useSession } from '@/features/auth/session'
import { registerSchema, type RegisterValues } from '@/features/auth/schemas'
import { AuthLayout, SocialButtons } from '@/features/auth/AuthLayout'
import { Field, FormError } from '@/components/form/Field'
import { Button } from '@/components/ui/button'
import { applyApiErrors, closeTarget, safeRedirect } from '@/lib/forms'

export const Route = createFileRoute('/register')({
  validateSearch: (raw: Record<string, unknown>): { redirect?: string } => ({ redirect: typeof raw.redirect === 'string' ? raw.redirect : undefined }),
  beforeLoad: async ({ context, search }) => {
    const user = await context.auth.ensureUser().catch(() => null)
    if (user) throw redirect({ to: safeRedirect(search.redirect) })
  },
  head: () => ({ meta: [{ title: 'Criar conta — Kurio' }] }),
  component: RegisterPage,
})

function RegisterPage() {
  const search = Route.useSearch()
  const navigate = useNavigate()
  const { signIn } = useSession()
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm<RegisterValues>({ resolver: zodResolver(registerSchema), defaultValues: { username: '', email: '', password: '', confirmPassword: '' } })
  const errors = form.formState.errors

  const mutation = useMutation({
    mutationFn: (v: RegisterValues) => api.auth.register({ username: v.username, email: v.email, password: v.password }),
    onSuccess: async (auth) => {
      await signIn(auth)
      toast.success('Conta criada! Conecte uma carteira quando quiser.')
      navigate({ to: safeRedirect(search.redirect), replace: true })
    },
    onError: (err) => setFormError(applyApiErrors(err, form.setError)),
  })

  return (
    <AuthLayout active="register" description="Crie seu perfil de colecionador e conecte uma carteira quando quiser." redirect={search.redirect} closeTo={closeTarget(search.redirect)}>
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={form.handleSubmit((values) => {
          setFormError(null)
          mutation.mutate(values)
        })}
      >
        <FormError message={formError} />
        <Field hideLabel label="Nome de usuário" autoComplete="username" placeholder="Nome de usuário" required registration={form.register('username')} error={errors.username} />
        <Field hideLabel label="E-mail" type="email" autoComplete="email" placeholder="Digite seu e-mail" required registration={form.register('email')} error={errors.email} />
        <Field hideLabel label="Senha" placeholder="Senha" type="password" autoComplete="new-password" required hint="Mínimo de 8 caracteres, com letras e números." registration={form.register('password')} error={errors.password} />
        <Field hideLabel label="Confirmar senha" placeholder="Confirmar senha" type="password" autoComplete="new-password" required registration={form.register('confirmPassword')} error={errors.confirmPassword} />
        <Button type="submit" size="lg" className="w-full" disabled={mutation.isPending}>
          {mutation.isPending ? 'Criando conta…' : 'Criar conta'}
        </Button>
      </form>
      <SocialButtons />
      <p className="text-center text-[14px]">
        Já tem uma conta?{' '}
        <Link to="/login" search={{ redirect: search.redirect, reason: undefined }} replace className="text-accent hover:underline">
          Entre
        </Link>
      </p>
    </AuthLayout>
  )
}
