import { Link } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import type { NftSummary } from '@/contracts'
import { formatEth } from '@/lib/money'
import { Skeleton } from '@/components/ui/skeleton'
import { IconCart, IconHeart, IconSearch } from '@/components/icons'
import { useFavorites } from '@/features/favorites/useFavorites'
import { useCartMutations } from '@/features/cart/queries'
import { nftDetailQueryOptions } from './queries'
import { cn } from '@/lib/utils'

const actionBtn = 'grid size-9 place-items-center rounded-[6px] bg-ink/90 text-foreground transition-colors hover:text-accent focus-visible:text-accent'

export function NftCard({ nft, priority = false, className }: { nft: NftSummary; priority?: boolean; className?: string }) {
  const favorites = useFavorites()
  const queryClient = useQueryClient()
  const { add } = useCartMutations()
  const fav = favorites.isFavorite(nft.id)
  const soldOut = nft.available === 0
  const rare = nft.rating >= 5 && !soldOut

  // Adição rápida: usa a edição mais acessível disponível (a mesma pré-selecionada no detalhe).
  const quickAdd = async () => {
    const detail = await queryClient.fetchQuery(nftDetailQueryOptions(nft.id))
    const edition = detail.editions.find((e) => e.available > 0 && e.price === detail.price) ?? detail.editions.find((e) => e.available > 0)
    if (edition) add.mutate({ nftId: nft.id, editionId: edition.id, quantity: 1 })
  }

  return (
    <article className={cn('group relative flex flex-col gap-3', className)} data-testid="nft-card">
      <div className="relative grid aspect-[258/300] place-items-center overflow-hidden bg-card max-md:rounded-[20px]">
        <img
          src={nft.image}
          alt={`Arte do NFT ${nft.name}`}
          width={250}
          height={250}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding="async"
          className={cn('aspect-square w-[92%] rounded-[20px] object-cover', soldOut && 'opacity-50 grayscale')}
        />
        {soldOut ? (
          <span className="absolute top-0 left-0 bg-border-soft px-3 py-1.5 text-[14px] font-medium text-foreground">Esgotado</span>
        ) : (
          rare && <span className="absolute top-0 left-0 bg-primary px-3 py-1.5 text-[14px] font-medium text-ink">RARO</span>
        )}
        {/* Mobile: coração sempre visível (frame Mobile / Início) */}
        <button
          type="button"
          onClick={() => favorites.toggle(nft.id, nft.name)} aria-busy={favorites.isLoading || undefined}
          aria-pressed={fav}
          aria-label={fav ? `Remover ${nft.name} dos favoritos` : `Favoritar ${nft.name}`}
          className="absolute top-3 right-3 z-10 grid size-8 place-items-center rounded-full bg-ink/80 text-foreground md:hidden"
        >
          <IconHeart filled={fav} width={18} height={18} className={fav ? 'text-accent' : ''} />
        </button>
        {/* Desktop: ações aparecem no hover/foco (frame Desktop / Login) */}
        <div className="absolute bottom-6 z-10 hidden gap-2 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 md:flex">
          <button type="button" className={actionBtn} onClick={quickAdd} disabled={soldOut || add.isPending} aria-label={`Adicionar ${nft.name} ao carrinho`}>
            <IconCart width={20} height={20} />
          </button>
          <button type="button" className={actionBtn} onClick={() => favorites.toggle(nft.id, nft.name)} aria-busy={favorites.isLoading || undefined} aria-pressed={fav} aria-label={fav ? `Remover ${nft.name} dos favoritos` : `Favoritar ${nft.name}`}>
            <IconHeart filled={fav} width={20} height={20} className={fav ? 'text-accent' : ''} />
          </button>
          <Link to="/nft/$nftId" params={{ nftId: nft.id }} className={actionBtn} aria-label={`Ver detalhes de ${nft.name}`}>
            <IconSearch width={20} height={20} />
          </Link>
        </div>
      </div>
      <div className="flex flex-col gap-1 px-0.5">
        <h3 className="text-[16px] leading-5 font-normal">
          <Link to="/nft/$nftId" params={{ nftId: nft.id }} className="hover:text-accent">
            {nft.name}
          </Link>
        </h3>
        <p className="flex items-baseline gap-2 text-[16px] leading-5">
          <span className="font-bold text-accent">
            <span className="sr-only">Preço: </span>
            {formatEth(nft.price)}
          </span>
          {nft.compareAtPrice && (
            <s className="text-muted-foreground [text-decoration:none]">
              <span className="sr-only">Preço anterior: </span>
              {formatEth(nft.compareAtPrice)}
            </s>
          )}
        </p>
      </div>
    </article>
  )
}

export function NftCardSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn('flex flex-col gap-3', className)} data-testid="nft-card-skeleton">
      <Skeleton className="aspect-[258/300] w-full rounded-none max-md:rounded-[20px]" />
      <div className="flex flex-col gap-1 px-0.5">
        <Skeleton className="h-5 w-3/4" />
        <Skeleton className="h-5 w-1/3" />
      </div>
    </div>
  )
}
