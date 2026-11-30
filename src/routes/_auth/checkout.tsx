import { createFileRoute, Link, useNavigate, useRouter } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import type { Network, Quote, User, Wallet, WalletProvider, WalletRole, WalletsResponse } from '@/contracts'
import { NETWORKS, WALLET_PROVIDERS } from '@/contracts'
import { api } from '@/api/endpoints'
import { qk } from '@/app/queryKeys'
import { toApiError } from '@/api/client'
import { useSession } from '@/features/auth/session'
import { cartQueryOptions, quoteQueryOptions } from '@/features/cart/queries'
import { walletsQueryOptions } from '@/features/account/queries'
import { usePlaceOrder } from '@/features/checkout/usePlaceOrder'
import { SummaryRows } from '@/features/cart/Summary'
import { CouponForm } from '@/features/cart/CouponForm'
import { ChangeNotices } from '@/features/cart/ChangeNotices'
import { useAnnouncer } from '@/components/announcer'
import { Breadcrumb } from '@/components/layout/Breadcrumb'
import { ErrorState } from '@/components/layout/ErrorState'
import { Field, FormError } from '@/components/form/Field'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { IconArrowLeft } from '@/components/icons'
import { formatEth } from '@/lib/money'
import { applyApiErrors } from '@/lib/forms'
import { session as sessionStore } from '@/lib/storage'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/_auth/checkout')({
  head: () => ({ meta: [{ title: 'Pagamento — Kurio' }] }),
  component: CheckoutPage,
})

const req = (label: string) => z.string().trim().min(1, `${label} é obrigatório.`)
const schema = z.object({
  displayName: req('Nome de exibição'),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_.]{3,20}$/, 'Use 3 a 20 caracteres: letras minúsculas, números, "_" ou ".".'),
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
  walletType: z.enum(['metamask', 'walletconnect', 'coinbase'], { message: 'Selecione uma carteira.' }),
  referralCode: req('Código de indicação'),
  email: z.string().trim().email('Informe um e-mail válido.'),
  ensName: req('Nome ENS'),
  note: z.string().max(280, 'Máximo de 280 caracteres.'),
  provider: z.enum(['metamask', 'walletconnect', 'coinbase'], { message: 'Selecione como conectar.' }),
})
type Values = z.infer<typeof schema>

const DRAFT_KEY = 'kurio:checkout-draft'
const PROVIDER_LABEL: Record<WalletProvider, string> = { metamask: 'MetaMask', walletconnect: 'WalletConnect', coinbase: 'Coinbase Wallet' }
const NETWORK_LABEL = Object.fromEntries(NETWORKS.map((n) => [n.id, n.label])) as Record<Network, string>
const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`

function valuesFrom(user: User, w: Wallet | null, draft?: Partial<Values> | null): Values {
  return {
    displayName: w?.displayName ?? user.displayName,
    username: user.username,
    network: w?.network ?? 'ethereum',
    profileName: w?.profileName ?? user.ensName ?? '',
    address: w?.address ?? '',
    secondaryRef: w?.secondaryRef ?? '',
    walletType: w?.provider ?? ('' as never),
    referralCode: w?.referralCode ?? '',
    email: w?.email ?? user.email,
    ensName: w?.ensName ?? user.ensName ?? '',
    note: '',
    provider: w?.provider ?? 'metamask',
    ...(draft ?? {}),
  }
}

function CheckoutPage() {
  const { user, cartScope } = useSession()
  const wallets = useQuery({ ...walletsQueryOptions(user!.id), enabled: !!user })
  if (!user) return null
  if (wallets.isPending) return <CheckoutSkeleton />
  if (wallets.isError) return <ErrorState className="container-page mt-8" error={wallets.error} onRetry={() => wallets.refetch()} />
  return <Checkout user={user} cartScope={cartScope} wallets={wallets.data} />
}

function CheckoutSkeleton() {
  return (
    <div className="container-page mt-8 grid gap-10 lg:grid-cols-[1fr_405px]" aria-busy="true" data-testid="checkout-skeleton">
      <Skeleton className="h-[560px] rounded-none" />
      <Skeleton className="h-[640px] rounded-none" />
    </div>
  )
}

function Checkout({ user, cartScope, wallets }: { user: User; cartScope: string; wallets: WalletsResponse }) {
  const navigate = useNavigate()
  const router = useRouter()
  const queryClient = useQueryClient()
  const announce = useAnnouncer()
  const cart = useQuery(cartQueryOptions(cartScope))
  const placement = usePlaceOrder(user.id, cartScope)
  const [role, setRole] = useState<WalletRole>(() => (sessionStore.get(`${DRAFT_KEY}:role`) as WalletRole) || (wallets.primary ? 'primary' : wallets.secondary ? 'secondary' : 'primary'))
  const [formError, setFormError] = useState<string | null>(null)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [reviewed, setReviewed] = useState<Quote | null>(null)
  const [showCoupon, setShowCoupon] = useState(false)
  const wallet = wallets[role]

  const draft = useMemo(() => {
    try {
      return JSON.parse(sessionStore.get(DRAFT_KEY) ?? 'null') as Partial<Values> | null
    } catch {
      return null
    }
  }, [])

  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: valuesFrom(user, wallet, draft) })
  const errors = form.formState.errors
  const values = form.watch()
  const network = (values.network || 'ethereum') as Network

  // Troca de carteira: recarrega os campos com os dados cadastrados.
  const switchRole = (next: WalletRole) => {
    setRole(next)
    sessionStore.set(`${DRAFT_KEY}:role`, next)
    form.reset(valuesFrom(user, wallets[next]))
    setReviewed(null)
  }

  // Rascunho preservado para retomada (ex.: sessão expirou no meio do checkout).
  useEffect(() => {
    sessionStore.set(DRAFT_KEY, JSON.stringify(values))
  }, [values])

  const quote = useQuery({ ...quoteQueryOptions(cartScope, network, 'checkout', cart.data?.version), enabled: !!cart.data?.items.length })
  const stale = !!reviewed && !!quote.data && reviewed.fingerprint !== quote.data.fingerprint
  const order = placement.order

  useEffect(() => {
    if (order?.status === 'confirmed') {
      sessionStore.remove(DRAFT_KEY)
      // Itens comprados saem do carrinho no servidor: sincroniza (independe do evento chegar).
      queryClient.invalidateQueries({ queryKey: qk.cart(cartScope) })
      queryClient.invalidateQueries({ queryKey: ['quote', cartScope] })
      toast.success('Compra confirmada!')
      navigate({ to: '/orders/$orderId', params: { orderId: order.id }, replace: true })
    } else if (order?.status === 'declined') {
      setReviewOpen(false)
      announce(`Pagamento recusado. ${order.declineReason ?? ''}`)
    }
  }, [order?.status, order?.id, order?.declineReason, navigate, announce, queryClient, cartScope])

  useEffect(() => {
    if (stale) announce('Os valores do pedido mudaram. Revise e confirme novamente.')
  }, [stale, announce])

  useEffect(() => {
    if (placement.error?.code === 'QUOTE_STALE' || placement.error?.code === 'AVAILABILITY_CONFLICT') setReviewed(null)
    if (placement.error) announce(placement.error.message)
  }, [placement.error, announce])

  const setWallet = (w: Wallet) => queryClient.setQueryData<WalletsResponse>(qk.wallets(user.id), (old) => ({ ...(old ?? { primary: null, secondary: null }), [w.role]: w }))

  const saveWallet = useMutation({
    mutationFn: (v: Values) =>
      api.wallets.save(role, {
        displayName: v.displayName,
        nickname: wallet?.nickname ?? (role === 'primary' ? 'Principal' : 'Reserva'),
        network: v.network,
        profileName: v.profileName,
        address: v.address,
        secondaryRef: v.secondaryRef || null,
        provider: v.walletType,
        referralCode: v.referralCode,
        email: v.email,
        ensName: v.ensName.replace(/\.eth$/i, ''),
      }),
  })
  const connect = useMutation({ mutationFn: (v: Values) => api.wallets.connect(role, v.network, v.provider) })
  const disconnect = useMutation({
    mutationFn: () => api.wallets.disconnect(role),
    onSuccess: (w) => {
      setWallet(w)
      setReviewed(null)
      setReviewOpen(false)
      announce('Carteira desconectada.')
    },
    onError: (err) => toast.error(toApiError(err).message),
  })

  const preparing = saveWallet.isPending || connect.isPending

  /** Valida o formulário, salva a carteira se mudou, conecta (simulação) e abre a revisão. */
  const review = form.handleSubmit(async (v) => {
    setFormError(null)
    try {
      let w = wallet
      const changed =
        !w ||
        w.displayName !== v.displayName.trim() ||
        w.network !== v.network ||
        w.profileName !== v.profileName.trim() ||
        w.address !== v.address.trim() ||
        (w.secondaryRef ?? '') !== v.secondaryRef.trim() ||
        w.provider !== v.walletType ||
        w.referralCode !== v.referralCode.trim() ||
        w.email !== v.email.trim().toLowerCase() ||
        w.ensName !== v.ensName.trim().toLowerCase().replace(/\.eth$/, '')
      if (changed) {
        w = await saveWallet.mutateAsync(v)
        setWallet(w)
        announce('Dados da carteira salvos na sua conta.')
      }
      if (!w!.connected) {
        w = await connect.mutateAsync(v)
        setWallet(w)
        announce(`${PROVIDER_LABEL[v.provider]} conectada na rede ${NETWORK_LABEL[v.network]}.`)
      }
      const fresh = await quote.refetch()
      if (!fresh.data) throw new Error('Não foi possível calcular a cotação.')
      if (!fresh.data.purchasable) {
        setFormError('Alguns itens não estão disponíveis na quantidade escolhida. Ajuste o carrinho.')
        return
      }
      setReviewed(fresh.data)
      setReviewOpen(true)
    } catch (err) {
      const e = toApiError(err)
      if (e.code === 'WALLET_REJECTED') setFormError('A conexão foi recusada na carteira. Tente novamente ou escolha outro app.')
      else setFormError(applyApiErrors(err, form.setError, { provider: 'walletType' }))
    }
  })

  const confirm = () => {
    if (!reviewed || stale || placement.submitting) return
    void placement.placeOrder({
      quoteFingerprint: reviewed.fingerprint,
      network,
      walletRole: role,
      provider: values.provider,
      buyer: { displayName: values.displayName, username: values.username, email: values.email, note: values.note.trim() || null },
    })
  }

  /* ----------------------------------------------------------- Render */

  if (placement.orderId && (placement.orderLoading || order?.status === 'pending' || order?.status === 'confirmed')) return <PendingOrder total={order?.total} />
  if (placement.submitting && !placement.orderId) return <PendingOrder submitting />
  if (cart.isPending) return <CheckoutSkeleton />
  if (cart.isError) return <ErrorState className="container-page mt-8" error={cart.error} onRetry={() => cart.refetch()} />
  if (!cart.data?.items.length && !order) {
    return (
      <div className="container-page mt-8 flex flex-col items-center gap-4 py-16 text-center">
        <h1 className="text-[24px] font-bold">Seu carrinho está vazio</h1>
        <Button asChild>
          <Link to="/">Explorar NFTs</Link>
        </Button>
      </div>
    )
  }

  const lines = (reviewed ?? quote.data)?.lines

  return (
    <div className="container-page mt-4 flex flex-col gap-6 pb-10 md:mt-8">
      <div className="hidden md:block">
        <Breadcrumb items={[{ label: 'Início', to: '/' }, { label: 'Mercado', to: '/' }, { label: 'Pagamento' }]} />
      </div>
      <div className="flex items-center gap-4">
        <button type="button" onClick={() => router.history.back()} className="grid size-9 place-items-center rounded-full bg-card md:hidden" aria-label="Voltar">
          <IconArrowLeft width={20} height={20} />
        </button>
        <h1 className="text-[20px] font-bold md:sr-only">Pagamento com carteira</h1>
      </div>
      <ChangeNotices />

      {order?.status === 'declined' && (
        <div role="alert" className="flex flex-col gap-3 border border-destructive/60 bg-destructive/10 p-5" data-testid="order-declined">
          <p className="text-[16px] font-bold">Pagamento recusado</p>
          <p className="text-[14px] text-muted-foreground">{order.declineReason} Nenhum valor foi cobrado e seus itens continuam no carrinho.</p>
          <Button variant="outline" className="self-start" onClick={() => (placement.reset(), setReviewed(null))}>
            Tentar novamente
          </Button>
        </div>
      )}

      <form noValidate onSubmit={review} className="grid items-start gap-10 lg:grid-cols-[1fr_405px] lg:gap-8">
        {/* ------------------------------------------- Perfil do colecionador */}
        <section aria-labelledby="buyer-title" className="flex flex-col gap-5">
          {/* Mobile: escolha da carteira cadastrada (frame Mobile / Pagamento) */}
          <fieldset className="flex flex-col gap-3 md:hidden">
            <div className="flex items-center justify-between">
              <legend className="text-[16px] font-bold">Carteira conectada</legend>
              <Link to="/account/wallets" className="text-[14px] font-bold text-accent">
                Trocar carteira
              </Link>
            </div>
            {(['secondary', 'primary'] as const).map((r) => {
              const w = wallets[r]
              if (!w) return null
              return (
                <label key={r} className={cn('flex cursor-pointer items-center gap-4 rounded-[16px] bg-card p-4 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring')}>
                  <input type="radio" name="wallet-role-m" checked={role === r} onChange={() => switchRole(r)} className="size-4 accent-[var(--primary-color)]" />
                  <span className="flex flex-col text-[14px]">
                    <span className="text-[16px] font-bold">{w.nickname}</span>
                    <span className="text-muted-foreground">{w.ensName ? `${w.ensName}.eth` : short(w.address)}</span>
                    <span className="text-muted-foreground">Rede {NETWORK_LABEL[w.network]}</span>
                  </span>
                </label>
              )
            })}
          </fieldset>

          <h2 id="buyer-title" className="text-[18px] font-bold max-md:mt-2">
            Perfil do colecionador
          </h2>
          {!wallets.primary && !wallets.secondary && (
            <p className="text-[14px] text-muted-foreground">Você ainda não tem carteira cadastrada: preencha os dados abaixo e ela será salva na sua conta.</p>
          )}
          <div className="grid gap-x-6 gap-y-5 md:grid-cols-2">
            <Field label="Nome de exibição" required registration={form.register('displayName')} error={errors.displayName} autoComplete="name" />
            <Field label="Nome de usuário" required registration={form.register('username')} error={errors.username} autoComplete="username" />
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-0.5">
                <Label htmlFor="co-network">Rede</Label>
                <span aria-hidden="true" className="text-[18px] leading-none text-accent">*</span>
              </div>
              <NativeSelect id="co-network" {...form.register('network')} aria-invalid={!!errors.network}>
                {NETWORKS.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.label}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <Field label="Nome do perfil" required registration={form.register('profileName')} error={errors.profileName} />
            <Field label="Endereço da carteira" required placeholder="Endereço 0x da carteira" registration={form.register('address')} error={errors.address} />
            <Field label="ENS ou carteira secundária (opcional)" hideLabel placeholder="ENS ou carteira secundária (opcional)" registration={form.register("secondaryRef")} error={errors.secondaryRef} className="md:pt-[30px]" />
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-0.5">
                <Label htmlFor="co-type">Tipo de carteira</Label>
                <span aria-hidden="true" className="text-[18px] leading-none text-accent">*</span>
              </div>
              <NativeSelect id="co-type" {...form.register('walletType')} aria-invalid={!!errors.walletType} aria-describedby={errors.walletType ? 'co-type-err' : undefined}>
                <option value="">Selecione uma carteira</option>
                {WALLET_PROVIDERS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </NativeSelect>
              {errors.walletType && (
                <p id="co-type-err" className="text-[12px] text-destructive">
                  {errors.walletType.message}
                </p>
              )}
            </div>
            <Field label="Código de indicação" required registration={form.register('referralCode')} error={errors.referralCode} />
            <Field label="E-mail" type="email" required registration={form.register('email')} error={errors.email} autoComplete="email" />
            <Field label="Nome ENS" required suffix=".eth" registration={form.register('ensName')} error={errors.ensName} />
          </div>

          {wallets.primary && wallets.secondary && (
            <label className="hidden cursor-pointer items-center gap-2 text-[16px] md:flex">
              <input type="checkbox" checked={role === 'secondary'} onChange={(e) => switchRole(e.target.checked ? 'secondary' : 'primary')} className="size-4 accent-[var(--primary-color)]" />
              Usar outra carteira? <span className="text-muted-foreground">({role === 'secondary' ? `${wallets.secondary.nickname}` : `${wallets.primary.nickname}`})</span>
            </label>
          )}

          <div className="flex flex-col gap-2 md:max-w-[350px]">
            <Label htmlFor="co-note">Observação do colecionador (opcional)</Label>
            <textarea
              id="co-note"
              rows={5}
              {...form.register('note')}
              aria-invalid={!!errors.note}
              className="rounded-[2px] border border-border bg-ink p-3 text-[14px] text-foreground outline-none focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-ring/40"
            />
          </div>
        </section>

        {/* ------------------------------------------------- Seus NFTs + pagamento */}
        <aside aria-labelledby="order-title" className="flex flex-col gap-4 lg:sticky lg:top-6">
          <h2 id="order-title" className="text-[18px] font-bold">
            Seus NFTs
          </h2>
          <div className="flex justify-between border-b border-primary/70 pb-2 text-[16px] font-bold" aria-hidden="true">
            <span>NFTs</span>
            <span>Subtotal</span>
          </div>
          <ul className="flex flex-col gap-3" aria-label="Itens do pedido">
            {lines?.map((l) => (
              <li key={l.itemId} className="flex items-center gap-3 bg-card pr-3 text-[14px]">
                <img src={l.image} alt="" width={70} height={70} className="size-[70px] object-cover" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-[16px] font-bold">{l.name}</span>
                  <span className="text-muted-foreground">ID do token: {l.tokenId}</span>
                </span>
                <span className="text-muted-foreground">(x {l.quantity})</span>
                <span className="text-[16px] font-bold text-accent">{formatEth(l.lineTotal)}</span>
              </li>
            )) ?? Array.from({ length: 2 }, (_, i) => <Skeleton key={i} className="h-[70px] w-full rounded-none" />)}
          </ul>
          {quote.data?.issues.map((i) => (
            <p key={i.message} role="alert" className="text-[13px] text-destructive">
              {i.message}
            </p>
          ))}
          {showCoupon || cart.data?.couponCode ? (
            <CouponForm appliedCode={cart.data?.couponCode ?? null} />
          ) : (
            <button type="button" onClick={() => setShowCoupon(true)} className="text-center text-[15px] hover:text-accent">
              Tem um código promocional? <span className="underline">Aplique aqui</span>
            </button>
          )}
          <SummaryRows quote={quote.data} isPending={quote.isPending} />

          <fieldset className="mt-2 flex flex-col gap-3">
            <legend className="mb-3 w-full text-center text-[18px] font-bold">Carteira e rede</legend>
            {WALLET_PROVIDERS.map((p) => (
              <label
                key={p.id}
                className={cn(
                  'flex h-11 cursor-pointer items-center gap-3 border px-4 text-[16px] transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring max-md:h-14 max-md:rounded-[16px] max-md:border-0 max-md:bg-card',
                  values.provider === p.id ? 'border-foreground' : 'border-border-soft',
                )}
              >
                <input type="radio" value={p.id} {...form.register('provider')} className="size-4 accent-[var(--primary-color)]" />
                <span aria-hidden="true" className="grid size-7 place-items-center rounded-full bg-surface-dark text-[12px] font-bold text-accent">
                  {p.label[0]}
                </span>
                {p.label}
              </label>
            ))}
            {wallet?.connected ? (
              <p className="flex items-center justify-between text-[13px] text-muted-foreground" data-testid="wallet-status">
                <span>
                  <span aria-hidden="true" className="text-success">● </span>
                  {wallet.nickname} conectada ({short(wallet.address)})
                </span>
                <button type="button" className="text-accent underline" onClick={() => disconnect.mutate()} disabled={disconnect.isPending}>
                  Desconectar
                </button>
              </p>
            ) : (
              <p className="text-[13px] text-muted-foreground" data-testid="wallet-status">
                ○ Carteira desconectada — será conectada ao confirmar.
              </p>
            )}
          </fieldset>

          <p className="flex items-center justify-end gap-4 text-[18px] font-bold md:hidden">
            Total: <span className="text-accent">{quote.data ? formatEth(quote.data.total) : '—'}</span>
          </p>
          <FormError message={formError} />
          {placement.error && !reviewOpen && (
            <p role="alert" className="text-[13px] text-destructive">
              {placement.error.message}
            </p>
          )}
          <Button type="submit" size="lg" className="w-full max-md:h-[56px] max-md:rounded-full" disabled={preparing || quote.isPending || !quote.data}>
            {saveWallet.isPending ? 'Salvando carteira…' : connect.isPending ? `Aguardando ${PROVIDER_LABEL[values.provider]}…` : 'Confirmar compra'}
          </Button>
        </aside>
      </form>

      {/* ------------------------------------------------------------ Revisão */}
      <Dialog open={reviewOpen && !!reviewed} onOpenChange={(o) => !placement.submitting && setReviewOpen(o)}>
        <DialogContent data-testid="review" className="max-w-[520px] rounded-none">
          <DialogHeader>
            <DialogTitle>Revise sua compra</DialogTitle>
            <DialogDescription>
              Pagamento com {PROVIDER_LABEL[values.provider]} na rede {NETWORK_LABEL[network]}
              {wallet ? ` · carteira ${wallet.nickname} (${short(wallet.address)})` : ''}. A cotação é revalidada antes da confirmação.
            </DialogDescription>
          </DialogHeader>
          {reviewed && (
            <>
              <ul className="flex flex-col gap-2 text-[14px]">
                {reviewed.lines.map((l) => (
                  <li key={l.itemId} className="flex justify-between gap-3">
                    <span>
                      {l.name} <span className="text-muted-foreground">· {l.editionLabel} (x {l.quantity})</span>
                    </span>
                    <span>{formatEth(l.lineTotal)}</span>
                  </li>
                ))}
              </ul>
              <SummaryRows quote={reviewed} isPending={false} />
            </>
          )}
          {stale && quote.data && (
            <div role="alert" className="flex flex-col gap-3 border border-accent/60 bg-accent/10 p-4 text-[14px]" data-testid="quote-changed">
              <p className="font-bold">Os valores mudaram desde a sua revisão</p>
              <p className="text-muted-foreground">
                Total anterior: <s>{formatEth(reviewed!.total)}</s> → novo total: <strong className="text-foreground">{formatEth(quote.data.total)}</strong>
                {!quote.data.purchasable && ' · Alguns itens não estão mais disponíveis.'}
              </p>
              <Button variant="outline" size="sm" className="self-start" onClick={() => (quote.data.purchasable ? setReviewed(quote.data) : navigate({ to: '/cart' }))}>
                {quote.data.purchasable ? 'Revisar com os novos valores' : 'Ajustar carrinho'}
              </Button>
            </div>
          )}
          {placement.error && !stale && (
            <p role="alert" className="text-[13px] text-destructive">
              {placement.error.message}
            </p>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setReviewOpen(false)} disabled={placement.submitting}>
              Voltar
            </Button>
            <Button onClick={confirm} disabled={stale || placement.submitting || quote.isFetching} data-testid="confirm-purchase">
              {placement.submitting ? 'Enviando…' : 'Confirmar e pagar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function PendingOrder({ total, submitting }: { total?: string; submitting?: boolean }) {
  return (
    <section className="container-page mt-16 flex flex-col items-center gap-5 text-center" aria-live="polite" data-testid="order-pending">
      <span aria-hidden="true" className="size-12 animate-spin rounded-full border-4 border-border-soft border-t-primary" />
      <h1 className="text-[24px] font-bold">{submitting ? 'Enviando pedido…' : 'Aguardando confirmação da transação'}</h1>
      <p className="max-w-md text-[14px] leading-[22px] text-muted-foreground">
        {total ? `Pagamento de ${formatEth(total)} em processamento. ` : ''}
        Você pode recarregar a página com segurança: o pedido será retomado sem criar outra compra.
      </p>
    </section>
  )
}
