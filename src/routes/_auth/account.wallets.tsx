import { createFileRoute } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import type { Wallet, WalletInput, WalletRole, WalletsResponse } from '@/contracts'
import { NETWORKS, WALLET_PROVIDERS } from '@/contracts'
import { api } from '@/api/endpoints'
import { qk } from '@/app/queryKeys'
import { useSession } from '@/features/auth/session'
import { walletsQueryOptions } from '@/features/account/queries'
import { AccountLayout } from '@/features/account/AccountLayout'
import { useAnnouncer } from '@/components/announcer'
import { Field, FormError } from '@/components/form/Field'
import { ErrorState } from '@/components/layout/ErrorState'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { applyApiErrors } from '@/lib/forms'

export const Route = createFileRoute('/_auth/account/wallets')({
  head: () => ({ meta: [{ title: 'Carteiras — Kurio' }] }),
  component: WalletsPage,
})

const req = (label: string) => z.string().trim().min(1, `${label} é obrigatório.`)
const walletSchema = z.object({
  displayName: req('Nome de exibição'),
  nickname: req('Apelido da carteira'),
  network: z.enum(['ethereum', 'polygon', 'solana'], { message: 'Selecione uma rede.' }),
  profileName: req('Nome do perfil'),
  address: z
    .string()
    .trim()
    .regex(/^0x[a-fA-F0-9]{40}$/, 'Endereço inválido: use 0x seguido de 40 caracteres hexadecimais.'),
  secondaryRef: z
    .string()
    .trim()
    .refine((v) => !v || /^0x[a-fA-F0-9]{40}$/.test(v) || /^[a-z0-9-]{3,}\.eth$/i.test(v), 'Use um endereço 0x ou um nome .eth.'),
  provider: z.enum(['metamask', 'walletconnect', 'coinbase'], { message: 'Selecione uma carteira.' }),
  referralCode: req('Código de indicação'),
  email: z.string().trim().email('Informe um e-mail válido.'),
  ensName: req('Nome ENS'),
})
type WalletValues = z.infer<typeof walletSchema>

const EMPTY: WalletValues = { displayName: '', nickname: '', network: '' as never, profileName: '', address: '', secondaryRef: '', provider: '' as never, referralCode: '', email: '', ensName: '' }
const toValues = (w: Wallet): WalletValues => ({ ...w, secondaryRef: w.secondaryRef ?? '' })

function WalletsPage() {
  const { user } = useSession()
  const query = useQuery(walletsQueryOptions(user!.id))
  const [addingSecondary, setAddingSecondary] = useState(false)
  const [sameAsPrimary, setSameAsPrimary] = useState(false)

  return (
    <AccountLayout title="Carteira principal" actions={query.data && !query.data.primary ? <a href="#wallet-primary-form" className="text-[18px] font-bold text-accent">Adicionar</a> : undefined}>
      <p className="-mt-6 text-[14px] text-muted-foreground">Estas carteiras ficam disponíveis no pagamento e para receber NFTs comprados.</p>
      {query.isPending ? (
        <Skeleton className="h-[520px] rounded-none" />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : (
        <>
          <WalletForm role="primary" userId={user!.id} wallet={query.data.primary} />
          <section aria-labelledby="secondary-title" className="mt-4 flex flex-col gap-4" data-testid="wallet-secondary">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="secondary-title" className="text-[18px] font-bold">
                Carteira secundária
              </h2>
              {!query.data.secondary && !addingSecondary && (
                <div className="flex items-center gap-3">
                  <label className="flex cursor-pointer items-center gap-2 text-[16px]">
                    <input type="checkbox" checked={sameAsPrimary} onChange={(e) => setSameAsPrimary(e.target.checked)} disabled={!query.data.primary} className="size-4 accent-[var(--primary-color)]" />
                    Igual à carteira principal
                  </label>
                  <button type="button" className="text-[18px] font-bold text-accent hover:underline" onClick={() => setAddingSecondary(true)}>
                    Adicionar
                  </button>
                </div>
              )}
            </div>
            {query.data.secondary || addingSecondary ? (
              <WalletForm
                role="secondary"
                userId={user!.id}
                wallet={query.data.secondary}
                template={sameAsPrimary ? query.data.primary : null}
                onCancel={query.data.secondary ? undefined : () => setAddingSecondary(false)}
              />
            ) : (
              <p className="text-[14px] text-muted-foreground">Você ainda não adicionou uma carteira secundária.</p>
            )}
          </section>
        </>
      )}
    </AccountLayout>
  )
}

function SelectField({ id, label, error, children, registration }: { id: string; label: string; error?: string; children: React.ReactNode; registration: ReturnType<ReturnType<typeof useForm<WalletValues>>['register']> }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-0.5">
        <Label htmlFor={id}>{label}</Label>
        <span aria-hidden="true" className="text-[18px] leading-none text-accent">
          *
        </span>
      </div>
      <NativeSelect id={id} {...registration} aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined}>
        {children}
      </NativeSelect>
      {error && (
        <p id={`${id}-err`} className="text-[12px] text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

function WalletForm({ role, userId, wallet, template, onCancel }: { role: WalletRole; userId: string; wallet: Wallet | null; template?: Wallet | null; onCancel?: () => void }) {
  const queryClient = useQueryClient()
  const announce = useAnnouncer()
  const [formError, setFormError] = useState<string | null>(null)
  const title = role === 'primary' ? 'Carteira principal' : 'Carteira secundária'
  // "Igual à carteira principal": copia os dados, exceto endereço e apelido.
  const initial = wallet ? toValues(wallet) : template ? { ...toValues(template), address: '', nickname: '' } : EMPTY
  const form = useForm<WalletValues>({ resolver: zodResolver(walletSchema), defaultValues: initial })
  const errors = form.formState.errors

  const mutation = useMutation({
    mutationFn: (v: WalletValues) => api.wallets.save(role, { ...v, ensName: v.ensName.replace(/\.eth$/i, ''), secondaryRef: v.secondaryRef || null } as WalletInput),
    onSuccess: (w) => {
      queryClient.setQueryData<WalletsResponse>(qk.wallets(userId), (old) => ({ ...(old ?? { primary: null, secondary: null }), [role]: w }))
      form.reset(toValues(w))
      toast.success(`${title} salva.`)
      announce(`${title} salva com sucesso.`)
    },
    onError: (err) => setFormError(applyApiErrors(err, form.setError)),
  })

  const id = `wallet-${role}`
  return (
    <form id={`${id}-form`} noValidate onSubmit={form.handleSubmit((v) => (setFormError(null), mutation.mutate(v)))} className="flex flex-col gap-6" data-testid={id} aria-label={title}>
      <FormError message={formError} />
      <div className="grid gap-x-7 gap-y-5 md:grid-cols-2">
        <Field label="Nome de exibição" required registration={form.register('displayName')} error={errors.displayName} />
        <Field label="Apelido da carteira" required registration={form.register('nickname')} error={errors.nickname} />
        <SelectField id={`${id}-network`} label="Rede" registration={form.register('network')} error={errors.network?.message}>
          <option value="">Selecione uma rede</option>
          {NETWORKS.map((n) => (
            <option key={n.id} value={n.id}>
              {n.label}
            </option>
          ))}
        </SelectField>
        <Field label="Nome do perfil" required registration={form.register('profileName')} error={errors.profileName} />
        <Field label="Endereço da carteira" required placeholder="Endereço 0x da carteira" registration={form.register('address')} error={errors.address} />
        <Field label="ENS ou carteira secundária (opcional)" hideLabel placeholder="ENS ou carteira secundária (opcional)" registration={form.register('secondaryRef')} error={errors.secondaryRef} className="md:pt-[30px]" />
        <SelectField id={`${id}-provider`} label="Tipo de carteira" registration={form.register('provider')} error={errors.provider?.message}>
          <option value="">Selecione uma carteira</option>
          {WALLET_PROVIDERS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </SelectField>
        <Field label="Código de indicação" required registration={form.register('referralCode')} error={errors.referralCode} />
        <Field label="E-mail" type="email" required registration={form.register('email')} error={errors.email} />
        <Field label="Nome ENS" required prefix=".eth" registration={form.register('ensName')} error={errors.ensName} />
      </div>
      <div className="flex gap-3">
        <Button type="submit" className="px-1" disabled={mutation.isPending}>
          {mutation.isPending ? 'Salvando…' : 'Salvar carteira'}
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancelar
          </Button>
        )}
      </div>
    </form>
  )
}
