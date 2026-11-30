import { createFileRoute, Link, useNavigate, useRouter } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import type { Nft } from '@/contracts'
import { NETWORKS } from '@/contracts'
import { nftDetailQueryOptions, nftListQueryOptions } from '@/features/catalog/queries'
import { cartQueryOptions, useCartMutations } from '@/features/cart/queries'
import { useFavorites } from '@/features/favorites/useFavorites'
import { useSession } from '@/features/auth/session'
import { isApiError } from '@/api/client'
import { formatEth } from '@/lib/money'
import { cn } from '@/lib/utils'
import { Breadcrumb } from '@/components/layout/Breadcrumb'
import { NotFound } from '@/components/layout/NotFound'
import { ErrorState } from '@/components/layout/ErrorState'
import { Stars } from '@/components/Stars'
import { CardCarousel } from '@/components/CardCarousel'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { IconArrowLeft, IconCart, IconHeart, IconLinkedin, IconMail, IconSearch, IconStar, IconTwitter } from '@/components/icons'
import { NftCard, NftCardSkeleton } from '@/features/catalog/NftCard'

export const Route = createFileRoute('/nft/$nftId')({
  loader: ({ context, params }) => {
    void context.queryClient.prefetchQuery(nftDetailQueryOptions(params.nftId))
  },
  head: () => ({ meta: [{ title: 'NFT — Kurio' }, { name: 'description', content: 'Detalhes, edições e compra do NFT na Kurio.' }] }),
  component: NftDetailPage,
})

function NftDetailPage() {
  const { nftId } = Route.useParams()
  const query = useQuery(nftDetailQueryOptions(nftId))

  useEffect(() => {
    if (query.data) document.title = `${query.data.name} — Kurio`
  }, [query.data])

  if (query.isError && isApiError(query.error) && query.error.code === 'NOT_FOUND') {
    return <NotFound title="NFT não encontrado" description="Este NFT não existe ou foi removido do mercado." />
  }

  return (
    <div className="container-page mt-4 flex flex-col gap-6 md:mt-8">
      <div className="hidden md:block">
        <Breadcrumb items={[{ label: 'Início', to: '/' }, { label: 'Mercado', to: '/' }]} />
      </div>
      {query.isPending ? (
        <DetailSkeleton />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} title="Não foi possível carregar o NFT" />
      ) : (
        <NftDetail nft={query.data} />
      )}
      {query.data && <MoreFromCollection nft={query.data} />}
    </div>
  )
}

function DetailSkeleton() {
  return (
    <div className="grid gap-8 md:grid-cols-[100px_minmax(0,444px)_1fr]" data-testid="detail-skeleton" aria-busy="true">
      <div className="hidden flex-col gap-4 md:flex">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="aspect-square w-full" />
        ))}
      </div>
      <div className="bg-card md:p-5">
        <Skeleton className="aspect-square w-full rounded-[20px]" />
      </div>
      <div className="flex flex-col gap-4">
        <Skeleton className="h-9 w-2/3" />
        <Skeleton className="h-7 w-28" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-7 w-60" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-24 w-2/3" />
      </div>
    </div>
  )
}

function Stepper({ value, max, onChange, disabled }: { value: number; max: number; onChange: (v: number) => void; disabled?: boolean }) {
  const btn = 'grid h-10 w-8 place-items-center rounded-full bg-primary text-[22px] leading-none font-bold text-ink transition-opacity hover:bg-accent disabled:cursor-not-allowed disabled:opacity-40'
  return (
    <div role="group" aria-label="Quantidade" className="flex items-center gap-3">
      <button type="button" className={btn} onClick={() => onChange(value - 1)} disabled={disabled || value <= 1} aria-label="Diminuir quantidade">
        −
      </button>
      <output aria-live="polite" className="w-6 text-center text-[18px]" data-testid="detail-qty">
        {value}
      </output>
      <button type="button" className={btn} onClick={() => onChange(value + 1)} disabled={disabled || value >= max} aria-label="Aumentar quantidade">
        +
      </button>
    </div>
  )
}

function NftDetail({ nft }: { nft: Nft }) {
  const navigate = useNavigate()
  const router = useRouter()
  const { cartScope, status } = useSession()
  const cart = useQuery({ ...cartQueryOptions(cartScope), enabled: status !== 'loading' })
  const { add } = useCartMutations()
  const favorites = useFavorites()
  const [imageIndex, setImageIndex] = useState(0)
  const [zoom, setZoom] = useState(false)
  // Seleção inicial: a edição disponível com o preço exibido no catálogo (a mais acessível).
  const initial = nft.editions.find((e) => e.available > 0 && e.price === nft.price) ?? nft.editions.find((e) => e.available > 0) ?? nft.editions[0]
  const [editionId, setEditionId] = useState(initial.id)
  const [quantity, setQuantity] = useState(1)
  const [tab, setTab] = useState<'details' | 'reviews'>('details')

  const edition = nft.editions.find((e) => e.id === editionId) ?? initial
  const inCart = cart.data?.items.find((i) => i.editionId === edition.id)?.quantity ?? 0
  const limit = Math.max(0, Math.min(edition.available, edition.maxPerOrder) - inCart)
  const allSoldOut = nft.editions.every((e) => e.available === 0)
  const blocked = limit === 0 || allSoldOut

  // Mantém a quantidade dentro do limite quando preço/estoque mudam em tempo real.
  useEffect(() => {
    if (quantity > Math.max(1, limit)) setQuantity(Math.max(1, limit))
  }, [limit, quantity])

  const fav = favorites.isFavorite(nft.id)
  const addToCart = (goToCart: boolean) =>
    add.mutate({ nftId: nft.id, editionId: edition.id, quantity }, { onSuccess: () => goToCart && navigate({ to: '/cart' }) })

  const availabilityText = useMemo(() => {
    if (edition.available === 0) return `Edição ${edition.label} esgotada.`
    if (inCart && limit === 0) return `Você já tem o máximo permitido (${inCart}) desta edição no carrinho.`
    return `${edition.available > 100 ? 'Disponível' : `${edition.available} disponível(is)`} · até ${edition.maxPerOrder} por pedido${inCart ? ` · ${inCart} no carrinho` : ''}`
  }, [edition, inCart, limit])

  const shareUrl = typeof window !== 'undefined' ? window.location.href : ''
  const networkLabel = NETWORKS.find((n) => n.id === nft.network)?.label ?? nft.network

  return (
    <div className="flex flex-col gap-14 pb-44 md:pb-0">
      <div className="grid gap-6 md:grid-cols-[100px_minmax(0,444px)_1fr] md:gap-7 lg:gap-8">
        {/* Miniaturas (desktop) */}
        <div className="hidden flex-col gap-4 md:flex" role="group" aria-label="Miniaturas">
          {nft.images.map((src, i) => (
            <button
              key={src + i}
              type="button"
              onClick={() => setImageIndex(i)}
              aria-label={`Ver imagem ${i + 1} de ${nft.images.length}`}
              aria-pressed={i === imageIndex}
              className={cn('overflow-hidden rounded-[6px] border-2 transition-colors', i === imageIndex ? 'border-accent' : 'border-transparent hover:border-border-soft')}
            >
              <img src={src} alt="" width={100} height={100} loading="lazy" className="aspect-square w-full object-cover" />
            </button>
          ))}
        </div>

        {/* Imagem principal */}
        <div className="relative bg-card p-0 md:self-start md:p-5 max-md:-mx-4 max-md:bg-transparent max-md:px-4">
          <img
            src={nft.images[imageIndex]}
            alt={`${nft.name} — imagem ${imageIndex + 1} de ${nft.images.length}`}
            width={404}
            height={404}
            fetchPriority="high"
            className="aspect-square w-full rounded-[20px] object-cover"
          />
          <button type="button" onClick={() => setZoom(true)} className="absolute top-2 right-2 hidden size-9 place-items-center rounded-full bg-ink/90 text-foreground hover:text-accent md:grid" aria-label="Ampliar imagem">
            <IconSearch width={22} height={22} />
          </button>
          {/* Controles sobrepostos (mobile) */}
          <button type="button" onClick={() => router.history.back()} className="absolute top-3 left-7 grid size-9 place-items-center rounded-full bg-ink/70 text-foreground md:hidden" aria-label="Voltar">
            <IconArrowLeft width={20} height={20} />
          </button>
          <button
            type="button"
            onClick={() => favorites.toggle(nft.id, nft.name)} aria-busy={favorites.isLoading || undefined}
            aria-pressed={fav}
            aria-label={fav ? `Remover ${nft.name} dos favoritos` : `Favoritar ${nft.name}`}
            className="absolute top-3 right-7 grid size-9 place-items-center rounded-full bg-ink/70 text-foreground md:hidden"
          >
            <IconHeart filled={fav} width={20} height={20} className={fav ? 'text-accent' : ''} />
          </button>
          <div className="mt-3 flex justify-center gap-2 md:hidden" role="group" aria-label="Imagens">
            {nft.images.map((_, i) => (
              <button key={i} type="button" onClick={() => setImageIndex(i)} aria-label={`Imagem ${i + 1}`} aria-pressed={i === imageIndex} className="grid size-6 place-items-center">
                <span className={cn('size-2 rounded-full', i === imageIndex ? 'bg-primary' : 'bg-primary/40')} />
              </button>
            ))}
          </div>
        </div>

        {/* Informações */}
        <section aria-labelledby="nft-title" className="flex flex-col gap-4 max-md:-mx-4 max-md:rounded-t-[28px] max-md:bg-card max-md:px-6 max-md:pt-6">
          <div className="flex flex-col gap-2 border-b border-border pb-3">
            <div className="flex items-center justify-between gap-3">
              <h1 id="nft-title" className="text-[22px] leading-8 font-bold md:text-[32px] md:leading-10">
                {nft.name}
              </h1>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border-soft px-2 py-1 text-[13px] md:hidden">
                <IconStar width={14} height={14} className="text-accent" /> {nft.rating.toLocaleString('pt-BR')}
                <span className="text-muted-foreground">({nft.reviewsCount})</span>
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="hidden text-[24px] font-bold text-accent md:block" data-testid="detail-price" aria-live="polite">
                <span className="sr-only">Preço da edição selecionada: </span>
                {formatEth(edition.price)}
              </p>
              <div className="hidden items-center gap-2 md:flex">
                <Stars rating={nft.rating} />
                <span className="text-[16px]">{nft.reviewsCount} avaliações de colecionadores</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <h2 className="hidden text-[16px] font-bold md:block">Sobre este NFT:</h2>
            <p className="text-[15px] leading-6 text-muted-foreground">{nft.description}</p>
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-[16px] font-bold">Edição:</legend>
            <div className="flex flex-wrap gap-2">
              {nft.editions.map((e) => {
                const selected = e.id === edition.id
                const soldOut = e.available === 0
                return (
                  <label
                    key={e.id}
                    className={cn(
                      'relative inline-flex h-7 cursor-pointer items-center rounded-full border px-2 text-[14px] transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
                      selected ? 'border-accent font-bold text-accent' : 'border-border-soft text-muted-foreground hover:border-primary',
                      soldOut && 'cursor-not-allowed text-muted-foreground/50 line-through hover:border-border-soft',
                    )}
                  >
                    <input
                      type="radio"
                      name="edition"
                      value={e.id}
                      checked={selected}
                      disabled={soldOut}
                      onChange={() => {
                        setEditionId(e.id)
                        setQuantity(1)
                      }}
                      className="sr-only"
                    />
                    {e.label}
                    {soldOut && <span className="sr-only"> (esgotada)</span>}
                  </label>
                )
              })}
            </div>
            <p className="text-[13px] text-muted-foreground" data-testid="availability">
              {availabilityText}
            </p>
          </fieldset>

          <div className="hidden flex-wrap items-center justify-between gap-3 md:flex">
            <Stepper value={quantity} max={Math.max(1, limit)} onChange={setQuantity} disabled={blocked} />
            <div className="flex gap-2">
              <Button className="w-[130px] uppercase" onClick={() => addToCart(true)} disabled={blocked || add.isPending}>
                {add.isPending ? '…' : 'Comprar'}
              </Button>
              <Button variant="outline" onClick={() => favorites.toggle(nft.id, nft.name)} aria-busy={favorites.isLoading || undefined} aria-pressed={fav} className="w-[130px] text-[15px] font-medium">
                <IconHeart filled={fav} /> {fav ? 'Favoritado' : 'Favoritar'}
              </Button>
            </div>
          </div>
          {allSoldOut && (
            <p role="status" className="rounded-[4px] border border-border-soft bg-surface-dark px-4 py-3 text-[14px]">
              Todas as edições deste NFT estão esgotadas.
            </p>
          )}

          <dl className="flex flex-col gap-2 text-[16px] text-muted-foreground">
            <div className="flex gap-2">
              <dt>ID do token:</dt>
              <dd>{nft.tokenId}</dd>
            </div>
            <div className="flex gap-2">
              <dt>Coleção:</dt>
              <dd>
                <Link to="/" search={{ collection: [nft.collection] }} hash="catalogo" className="hover:text-accent">
                  {nft.collection}
                </Link>
              </dd>
            </div>
            <div className="flex gap-2">
              <dt>Atributos:</dt>
              <dd>{nft.attributes.join(', ')}</dd>
            </div>
          </dl>
          <div className="hidden items-center gap-3 text-[16px] md:flex">
            <span className="font-bold">Compartilhar este NFT:</span>
            <a href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`} target="_blank" rel="noopener noreferrer" aria-label="Compartilhar no LinkedIn (abre em nova aba)" className="hover:text-accent">
              <IconLinkedin width={20} height={20} />
            </a>
            <a href={`mailto:?subject=${encodeURIComponent(nft.name)}&body=${encodeURIComponent(shareUrl)}`} aria-label="Compartilhar por e-mail" className="hover:text-accent">
              <IconMail width={20} height={20} />
            </a>
            <a href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(nft.name)}`} target="_blank" rel="noopener noreferrer" aria-label="Compartilhar no X/Twitter (abre em nova aba)" className="hover:text-accent">
              <IconTwitter width={20} height={20} />
            </a>
          </div>
        </section>
      </div>

      {/* Barra de compra fixa (mobile) */}
      <div className="fixed inset-x-0 bottom-0 z-40 flex flex-col gap-3 rounded-t-[28px] border-t border-border bg-card px-6 pt-4 pb-[max(16px,env(safe-area-inset-bottom))] md:hidden">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-[14px]">Qtd.</span>
            <Stepper value={quantity} max={Math.max(1, limit)} onChange={setQuantity} disabled={blocked} />
          </div>
          <p className="text-[20px] font-bold text-accent">{formatEth(edition.price)}</p>
        </div>
        <div className="flex gap-3">
          <Button size="lg" className="flex-1 rounded-full" onClick={() => addToCart(true)} disabled={blocked || add.isPending}>
            Comprar NFT
          </Button>
          <Button size="icon" variant="outline" className="size-[45px] rounded-full" onClick={() => addToCart(false)} disabled={blocked || add.isPending} aria-label="Adicionar ao carrinho">
            <IconCart />
          </Button>
        </div>
      </div>

      <section aria-label="Informações adicionais" className="flex flex-col gap-4">
        <div role="tablist" aria-label="Informações do NFT" className="flex gap-8 border-b border-border">
          {(
            [
              ['details', 'Detalhes do NFT'],
              ['reviews', `Avaliações de colecionadores (${nft.reviewsCount})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              role="tab"
              id={`tab-${id}`}
              aria-selected={tab === id}
              aria-controls={`panel-${id}`}
              tabIndex={tab === id ? 0 : -1}
              onClick={() => setTab(id)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                  const next = tab === 'details' ? 'reviews' : 'details'
                  setTab(next)
                  document.getElementById(`tab-${next}`)?.focus()
                }
              }}
              className={cn('-mb-px border-b-[3px] pb-1.5 text-[16px] md:text-[18px]', tab === id ? 'border-accent font-bold text-accent' : 'border-transparent text-foreground hover:text-accent')}
            >
              {label}
            </button>
          ))}
        </div>
        {tab === 'details' ? (
          <div role="tabpanel" id="panel-details" aria-labelledby="tab-details" tabIndex={0} className="flex flex-col gap-4 text-[15px] leading-6 text-muted-foreground">
            <p className="whitespace-pre-line">{nft.about}</p>
            <dl className="flex flex-col gap-3">
              <div>
                <dt className="font-bold text-foreground">Rede:</dt>
                <dd>Cunhado na {networkLabel} com procedência imutável e metadados armazenados no IPFS.</dd>
              </div>
              <div>
                <dt className="font-bold text-foreground">Contrato:</dt>
                <dd>{nft.contract} • Contrato inteligente ERC-721 verificado.</dd>
              </div>
              <div>
                <dt className="font-bold text-foreground">Direitos autorais:</dt>
                <dd>
                  Direitos autorais do criador: {nft.royalty} nas vendas secundárias, pagos automaticamente pelos mercados compatíveis.
                </dd>
              </div>
            </dl>
          </div>
        ) : (
          <div role="tabpanel" id="panel-reviews" aria-labelledby="tab-reviews" tabIndex={0} className="flex flex-col gap-3 text-[15px] text-muted-foreground">
            <div className="flex items-center gap-3">
              <Stars rating={nft.rating} />
              <span>
                Média {nft.rating.toLocaleString('pt-BR')} de 5 · {nft.reviewsCount} avaliações
              </span>
            </div>
            <p>Os comentários individuais dos colecionadores não fazem parte desta demonstração.</p>
          </div>
        )}
      </section>

      <Dialog open={zoom} onOpenChange={setZoom}>
        <DialogContent className="max-w-[min(90vw,720px)] p-3">
          <DialogTitle className="sr-only">{nft.name} ampliado</DialogTitle>
          <DialogDescription className="sr-only">Imagem ampliada do NFT</DialogDescription>
          <img src={nft.images[imageIndex]} alt={`${nft.name} ampliado`} className="w-full rounded-[16px]" />
        </DialogContent>
      </Dialog>
    </div>
  )
}

function MoreFromCollection({ nft }: { nft: Nft }) {
  const query = useQuery(nftListQueryOptions({ sort: 'rating', page: 1, pageSize: 11 }))
  const items = query.data?.items.filter((n) => n.id !== nft.id).slice(0, 10) ?? []
  if (query.isSuccess && !items.length) return null
  return (
    <section aria-labelledby="more-title" className="mt-10 flex flex-col gap-6">
      <h2 id="more-title" className="border-b border-border pb-2 text-[18px] font-bold text-accent md:text-[20px]">
        Mais desta coleção
      </h2>
      <CardCarousel label="Mais desta coleção" itemCount={items.length}>
        {query.isPending
          ? Array.from({ length: 5 }, (_, i) => (
              <li key={i} className="snap-start">
                <NftCardSkeleton />
              </li>
            ))
          : items.map((n) => (
              <li key={n.id} className="snap-start">
                <NftCard nft={n} />
              </li>
            ))}
      </CardCarousel>
    </section>
  )
}
