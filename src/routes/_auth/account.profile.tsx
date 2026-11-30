import { createFileRoute } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import type { Session, User } from '@/contracts'
import { api } from '@/api/endpoints'
import { qk } from '@/app/queryKeys'
import { toApiError } from '@/api/client'
import { useSession } from '@/features/auth/session'
import { profileQueryOptions } from '@/features/account/queries'
import { AccountLayout } from '@/features/account/AccountLayout'
import { passwordRule } from '@/features/auth/schemas'
import { useAnnouncer } from '@/components/announcer'
import { Field, FormError } from '@/components/form/Field'
import { ErrorState } from '@/components/layout/ErrorState'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { IconImage } from '@/components/icons'
import { applyApiErrors } from '@/lib/forms'

export const Route = createFileRoute('/_auth/account/profile')({
  head: () => ({ meta: [{ title: 'Perfil do colecionador — Kurio' }] }),
  component: ProfilePage,
})

const profileSchema = z.object({
  displayName: z.string().trim().min(2, 'Use entre 2 e 40 caracteres.').max(40, 'Use entre 2 e 40 caracteres.'),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_.]{3,20}$/, 'Use 3 a 20 caracteres: letras minúsculas, números, "_" ou ".".'),
  email: z.string().trim().email('Informe um e-mail válido.'),
  ensName: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^([a-z0-9-]{3,32}(\.[a-z0-9-]{2,32})?)?$/, 'Nome ENS inválido.'),
  walletNickname: z.string().trim().max(30, 'Máximo de 30 caracteres.'),
})

function ProfilePage() {
  const { user, token } = useSession()
  const query = useQuery(profileQueryOptions(user!.id))
  return (
    <AccountLayout title="Perfil do colecionador">
      {query.isPending ? (
        <Skeleton className="h-[640px] rounded-none" />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : (
        <ProfileForm profile={query.data} token={token!} />
      )}
    </AccountLayout>
  )
}

function useSyncUser(token: string) {
  const queryClient = useQueryClient()
  return (u: User) => {
    queryClient.setQueryData(qk.profile(u.id), u)
    queryClient.setQueryData<Session>(qk.session(token), (old) => (old ? { ...old, user: u } : old))
  }
}

const combinedSchema = profileSchema
  .extend({ currentPassword: z.string(), newPassword: z.string(), confirmPassword: z.string() })
  .superRefine((v, ctx) => {
    // A troca de senha é opcional: só valida se algum campo de senha foi preenchido.
    if (!v.currentPassword && !v.newPassword && !v.confirmPassword) return
    if (!v.currentPassword) ctx.addIssue({ code: 'custom', path: ['currentPassword'], message: 'Informe a senha atual.' })
    const parsed = passwordRule.safeParse(v.newPassword)
    if (!parsed.success) ctx.addIssue({ code: 'custom', path: ['newPassword'], message: parsed.error.issues[0].message })
    if (v.newPassword !== v.confirmPassword) ctx.addIssue({ code: 'custom', path: ['confirmPassword'], message: 'As senhas não conferem.' })
  })
type CombinedValues = z.infer<typeof combinedSchema>

/** Formulário único do frame "Perfil do Colecionador": dados, avatar e alteração de senha. */
function ProfileForm({ profile, token }: { profile: User; token: string }) {
  const sync = useSyncUser(token)
  const announce = useAnnouncer()
  const [formError, setFormError] = useState<string | null>(null)
  const toValues = (p: User): CombinedValues => ({
    displayName: p.displayName,
    username: p.username,
    email: p.email,
    ensName: p.ensName ?? '',
    walletNickname: p.walletNickname ?? '',
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  })
  const form = useForm<CombinedValues>({ resolver: zodResolver(combinedSchema), defaultValues: toValues(profile) })
  const errors = form.formState.errors

  const mutation = useMutation({
    mutationFn: async (v: CombinedValues) => {
      const dirty = form.formState.dirtyFields
      let user = profile
      if (dirty.displayName || dirty.username || dirty.email || dirty.ensName || dirty.walletNickname) {
        user = await api.me.update({ displayName: v.displayName, username: v.username, email: v.email, ensName: v.ensName || null, walletNickname: v.walletNickname || null })
        sync(user)
      }
      if (v.newPassword) await api.me.password({ currentPassword: v.currentPassword, newPassword: v.newPassword })
      return { user, passwordChanged: !!v.newPassword }
    },
    onSuccess: ({ user, passwordChanged }) => {
      form.reset(toValues(user))
      const msg = passwordChanged ? 'Perfil e senha atualizados.' : 'Perfil atualizado.'
      toast.success(msg)
      announce(msg)
    },
    onError: (err) => setFormError(applyApiErrors(err, form.setError)),
  })

  return (
    <form noValidate onSubmit={form.handleSubmit((v) => (setFormError(null), mutation.mutate(v)))} className="flex flex-col gap-6" data-testid="profile-form">
      <FormError message={formError} />
      <div className="grid gap-x-7 gap-y-6 md:grid-cols-2">
        <div className="flex flex-col gap-6">
          <Field label="Nome de exibição" required registration={form.register('displayName')} error={errors.displayName} autoComplete="nickname" />
          <Field label="E-mail" type="email" required registration={form.register('email')} error={errors.email} autoComplete="email" />
          <Field label="Apelido da carteira" required registration={form.register('walletNickname')} error={errors.walletNickname} />
        </div>
        <div className="flex flex-col gap-6">
          <Field label="Nome de usuário" required registration={form.register('username')} error={errors.username} autoComplete="username" />
          <Field label="Nome ENS" required prefix=".eth" registration={form.register('ensName')} error={errors.ensName} hint="Ex.: nova.kurio" />
          <AvatarField profile={profile} token={token} />
        </div>
      </div>

      <fieldset className="flex flex-col gap-6 md:max-w-[calc(50%-14px)]">
        <legend className="mb-6 text-[18px] font-bold">Alterar senha</legend>
        <Field label="Senha atual" type="password" autoComplete="current-password" registration={form.register('currentPassword')} error={errors.currentPassword} />
        <Field label="Nova senha" type="password" autoComplete="new-password" hint="Mínimo de 8 caracteres, com letras e números." registration={form.register('newPassword')} error={errors.newPassword} />
        <Field label="Confirmar nova senha" type="password" autoComplete="new-password" registration={form.register('confirmPassword')} error={errors.confirmPassword} />
      </fieldset>

      <Button type="submit" className="w-[131px] self-start" disabled={mutation.isPending}>
        {mutation.isPending ? 'Salvando…' : 'Salvar'}
      </Button>
    </form>
  )
}

function readAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

function AvatarField({ profile, token }: { profile: User; token: string }) {
  const sync = useSyncUser(token)
  const announce = useAnnouncer()
  const inputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const mutation = useMutation({
    mutationFn: (dataUrl: string | null) => api.me.avatar(dataUrl),
    onSuccess: (u) => {
      sync(u)
      const msg = u.avatarUrl ? 'Avatar atualizado.' : 'Avatar removido.'
      toast.success(msg)
      announce(msg)
    },
    onError: (err) => setError(toApiError(err).fieldErrors.avatar ?? toApiError(err).message),
  })

  const onFile = async (file: File | undefined) => {
    setError(null)
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return setError('Envie uma imagem PNG, JPG ou WebP.')
    if (file.size > 1024 * 1024) return setError('A imagem deve ter no máximo 1 MB.')
    mutation.mutate(await readAsDataUrl(file))
  }

  useEffect(() => {
    if (inputRef.current) inputRef.current.value = ''
  }, [profile.avatarUrl])

  return (
    <div className="flex flex-col gap-2" role="group" aria-labelledby="avatar-label">
      <span id="avatar-label" className="text-[14px] font-medium">
        Avatar
      </span>
      <div className="flex items-center gap-6">
        {profile.avatarUrl ? (
          <img src={profile.avatarUrl} alt="Seu avatar atual" className="size-[50px] rounded-full object-cover" data-testid="avatar-image" />
        ) : (
          <span className="grid size-[50px] place-items-center rounded-full bg-surface-dark text-accent" role="img" aria-label="Sem avatar">
            <IconImage width={24} height={24} />
          </span>
        )}
        <input ref={inputRef} id="avatar-input" type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} aria-describedby="avatar-hint" aria-label="Arquivo do avatar" />
        <Button type="button" className="w-[98px]" onClick={() => inputRef.current?.click()} disabled={mutation.isPending}>
          {mutation.isPending ? '…' : 'Alterar'}
        </Button>
        <button type="button" className="text-[14px] hover:text-accent disabled:opacity-50" onClick={() => mutation.mutate(null)} disabled={mutation.isPending || !profile.avatarUrl}>
          Remover
        </button>
      </div>
      <p id="avatar-hint" className="text-[12px] text-muted-foreground">
        PNG, JPG ou WebP, até 1 MB.
      </p>
      {error && (
        <p role="alert" className="text-[12px] text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
