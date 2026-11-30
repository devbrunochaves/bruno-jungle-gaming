import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import type { CartItem, QuoteIssue } from '@/contracts'
import { useSession } from '@/features/auth/session'
import { cartQueryOptions, quoteQueryOptions, useCartMutations } from '@/features/cart/queries'
import { SummaryRows } from '@/features/cart/Summary'
import { CouponForm } from '@/features/cart/CouponForm'
import { ChangeNotices } from '@/features/cart/ChangeNotices'
import { nftListQueryOptions } from '@/features/catalog/queries'
import { NftCard, NftCardSkeleton } from '@/features/catalog/NftCard'
import { Breadcrumb } from '@/components/layout/Breadcrumb'
import { ErrorState } from '@/components/layout/ErrorState'
import { CardCarousel } from '@/components/CardCarousel'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { IconArrowLeft, IconDelete } from '@/components/icons'
import { formatEth } from '@/lib/money'

export const Route = createFileRoute('/cart')({
  head: () => ({ meta: [{ title: 'Carrinho — Kurio' }] }),
  component: CartPage,
})

function MiniStepper({ value, max, onChange, disabled, label }: { value: number; max: number; onChange: (v: number) => void; disabled?: boolean; label: string }) {
  const btn = 'grid h-6 w-[18px] place-items-center rounded-full bg-primary text-[14px] leading-none font-bold text-ink hover:bg-accent disabled:cursor-not-allowed disabled:opacity-40 max-md:size-7 max-md:bg-transparent max-md:border max-md:border-border-soft max-md:text-foreground'
  return (
    <div role="group" aria-label={label} className="flex items-center gap-3">
      <button type="button" className={btn} onClick={() => onChange(value - 1)} disabled={disabled || value <= 1} aria-label="Diminuir quantidade">
        −
      </button>
      <output className="w-5 text-center text-[16px]" data-testid="row-qty">
        {value}
      </output>
      <button type="button" className={btn} onClick={() => onChange(value + 1)} disabled={disabled || value >= max} aria-label="Aumentar quantidade">
        +
      </button>
    </div>
  )
}

function CartRow({ item, issue }: { item: CartItem; issue?: QuoteIssue }) {
  const { update, remove } = useCartMutations()
  const busy = (update.isPending && update.variables?.itemId === item.id) || (remove.isPending && remove.variables === item.id)
  const max = Math.max(item.quantity, Math.min(item.available, item.maxPerOrder))
  return (
    <li data-testid="cart-row" aria-busy={busy} className="flex flex-col gap-1">
      <div className="grid grid-cols-[100px_1fr] items-center bg-card max-md:overflow-hidden max-md:rounded-[16px] md:h-[70px] md:grid-cols-[70px_minmax(0,1.6fr)_0.9fr_0.9fr_1fr_56px]">
        <img src={item.image} alt="" width={70} height={70} className="h-full w-full object-cover max-md:aspect-square max-md:h-[100px]" />
        <div className="flex min-w-0 flex-col gap-0.5 px-4 max-md:py-2">
          <Link to="/nft/$nftId" params={{ nftId: item.nftId }} className="truncate text-[16px] font-bold hover:text-accent">
            {item.name}
          </Link>
          <span className="truncate text-[14px] text-muted-foreground">
            <span className="md:hidden">Edição: {item.editionLabel}</span>
            <span className="max-md:hidden">
              ID do token: {item.tokenId} <span className="ml-1 rounded-full border border-border-soft px-1.5 text-[12px]">{item.editionLabel}</span>
            </span>
          </span>
          <span className="text-[18px] font-bold text-accent md:hidden">{formatEth(item.lineTotal)}</span>
          <div className="mt-1 flex items-center justify-between md:hidden">
            <MiniStepper value={item.quantity} max={max} label={`Quantidade de ${item.name}`} disabled={busy} onChange={(q) => q !== item.quantity && update.mutate({ itemId: item.id, quantity: q })} />
            <Button variant="ghost" size="icon-sm" onClick={() => remove.mutate(item.id)} disabled={busy} aria-label={`Remover ${item.name} do carrinho`}>
              <IconDelete />
            </Button>
          </div>
        </div>
        <p className="text-[16px] font-bold text-muted-foreground max-md:hidden" data-testid="row-price">
          <span className="sr-only">Preço unitário: </span>
          {formatEth(item.unitPrice)}
        </p>
        <div className="max-md:hidden">
          <MiniStepper value={item.quantity} max={max} label={`Quantidade de ${item.name}`} disabled={busy} onChange={(q) => q !== item.quantity && update.mutate({ itemId: item.id, quantity: q })} />
        </div>
        <p className="text-[16px] font-bold text-accent max-md:hidden" data-testid="row-total">
          <span className="sr-only">Total do item: </span>
          {formatEth(item.lineTotal)}
        </p>
        <Button variant="ghost" size="icon-sm" className="max-md:hidden" onClick={() => remove.mutate(item.id)} disabled={busy} aria-label={`Remover ${item.name} do carrinho`}>
          <IconDelete />
        </Button>
      </div>
      {issue && (
        <p role="alert" className="text-[13px] text-destructive">
          {issue.message}
        </p>
      )}
    </li>
  )
}

function CartPage() {
  const navigate = useNavigate()
  const { cartScope, status } = useSession()
  const cart = useQuery({ ...cartQueryOptions(cartScope), enabled: status !== 'loading' })
  const hasItems = !!cart.data?.items.length
  const quote = useQuery({ ...quoteQueryOptions(cartScope, 'ethereum', 'cart', cart.data?.version), enabled: hasItems })
  const issues = new Map((quote.data?.issues ?? []).filter((i) => i.itemId).map((i) => [i.itemId!, i]))
  const blocked = !!quote.data && !quote.data.purchasable

  return (
    <div className="container-page mt-4 flex flex-col gap-6 md:mt-8">
      <div className="hidden md:block">
        <Breadcrumb items={[{ label: 'Início', to: '/' }, { label: 'Mercado', to: '/' }, { label: 'Carrinho' }]} />
      </div>
      <div className="relative flex items-center justify-center md:hidden">
        <Link to="/" className="absolute left-0 grid size-9 place-items-center rounded-full bg-card" aria-label="Voltar ao mercado">
          <IconArrowLeft width={20} height={20} />
        </Link>
        <h1 className="text-[20px] font-bold">Carrinho de NFTs</h1>
      </div>
      <h1 className="sr-only max-md:hidden">Carrinho de NFTs</h1>
      <ChangeNotices />

      {cart.isPending ? (
        <div className="grid gap-10 lg:grid-cols-[1fr_332px] lg:gap-[86px]" aria-busy="true" data-testid="cart-skeleton">
          <div className="flex flex-col gap-3">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-[70px] w-full rounded-none max-md:h-[100px] max-md:rounded-[16px]" />
            ))}
          </div>
          <Skeleton className="h-[330px] w-full rounded-none" />
        </div>
      ) : cart.isError ? (
        <ErrorState error={cart.error} onRetry={() => cart.refetch()} title="Não foi possível carregar o carrinho" />
      ) : !hasItems ? (
        <div className="flex flex-col items-center gap-4 bg-card px-6 py-16 text-center" data-testid="cart-empty">
          <h2 className="text-[20px] font-bold">Seu carrinho está vazio</h2>
          <p className="max-w-sm text-[14px] text-muted-foreground">Explore o mercado e escolha a edição dos NFTs que você quer colecionar.</p>
          <Button asChild>
            <Link to="/">Explorar NFTs</Link>
          </Button>
        </div>
      ) : (
        <div className="grid items-start gap-10 lg:grid-cols-[1fr_332px] lg:gap-[86px]">
          <section aria-labelledby="items-title">
            <h2 id="items-title" className="sr-only">
              Itens
            </h2>
            <div aria-hidden="true" className="mb-3 hidden grid-cols-[70px_minmax(0,1.6fr)_0.9fr_0.9fr_1fr_56px] border-b border-primary/70 pb-2 text-[16px] font-bold md:grid">
              <span className="col-span-2">NFTs</span>
              <span>Preço</span>
              <span>Edições</span>
              <span>Total</span>
              <span />
            </div>
            <ul aria-label="Itens do carrinho" className="flex flex-col gap-3">
              {cart.data.items.map((item) => (
                <CartRow key={item.id} item={item} issue={issues.get(item.id)} />
              ))}
            </ul>
          </section>

          <aside aria-labelledby="summary-title" className="flex flex-col gap-5 max-md:-mx-4 max-md:rounded-t-[28px] max-md:bg-card max-md:px-6 max-md:py-6 lg:sticky lg:top-6">
            <h2 id="summary-title" className="border-b border-primary/70 pb-2 text-[20px] font-bold max-md:sr-only">
              Resumo da carteira
            </h2>
            <CouponForm appliedCode={cart.data.couponCode} />
            {quote.isError ? <ErrorState error={quote.error} onRetry={() => quote.refetch()} title="Não foi possível calcular o resumo" className="py-6" /> : <SummaryRows quote={quote.data} isPending={quote.isPending} />}
            {quote.isFetching && !quote.isPending && (
              <p className="text-[12px] text-muted-foreground" role="status">
                Atualizando valores…
              </p>
            )}
            {blocked && (
              <p role="alert" className="text-[13px] text-destructive">
                Ajuste os itens indicados para continuar.
              </p>
            )}
            <div className="flex flex-col items-center gap-4">
              <Button size="lg" className="w-full max-md:h-[56px] max-md:rounded-full max-md:bg-gradient-to-r max-md:from-primary max-md:to-accent" onClick={() => navigate({ to: '/checkout' })} disabled={blocked || quote.isPending}>
                Conectar e finalizar
              </Button>
              <Link to="/" hash="catalogo" className="text-[16px] text-accent hover:underline max-md:hidden">
                Continuar explorando
              </Link>
            </div>
          </aside>
        </div>
      )}

      <AlsoViewed />
    </div>
  )
}

function AlsoViewed() {
  const query = useQuery(nftListQueryOptions({ tab: 'trending', sort: 'rating', page: 1, pageSize: 10 }))
  if (query.isSuccess && !query.data.items.length) return null
  return (
    <section aria-labelledby="also-title" className="mt-16 flex flex-col gap-6 max-md:hidden">
      <h2 id="also-title" className="border-b border-primary/70 pb-2 text-[20px] font-bold text-accent">
        Colecionadores também viram
      </h2>
      <CardCarousel label="Colecionadores também viram" itemCount={query.data?.items.length ?? 0}>
        {query.isPending
          ? Array.from({ length: 5 }, (_, i) => (
              <li key={i} className="snap-start">
                <NftCardSkeleton />
              </li>
            ))
          : query.data?.items.map((n) => (
              <li key={n.id} className="snap-start">
                <NftCard nft={n} />
              </li>
            ))}
      </CardCarousel>
    </section>
  )
}
