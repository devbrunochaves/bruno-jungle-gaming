import { createFileRoute, Link } from '@tanstack/react-router'
import { useQueries } from '@tanstack/react-query'
import { useFavorites } from '@/features/favorites/useFavorites'
import { AccountLayout } from '@/features/account/AccountLayout'
import { nftDetailQueryOptions } from '@/features/catalog/queries'
import { NftCard, NftCardSkeleton } from '@/features/catalog/NftCard'
import { Button } from '@/components/ui/button'

export const Route = createFileRoute('/_auth/account/favorites')({
  head: () => ({ meta: [{ title: 'Lista de interesse — Kurio' }] }),
  component: FavoritesPage,
})

function FavoritesPage() {
  const favorites = useFavorites()
  const details = useQueries({ queries: favorites.ids.map((id) => nftDetailQueryOptions(id)) })
  return (
    <AccountLayout title="Lista de interesse">
      {favorites.isLoading ? (
        <ul className="grid grid-cols-2 gap-6 md:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <li key={i}>
              <NftCardSkeleton />
            </li>
          ))}
        </ul>
      ) : favorites.ids.length === 0 ? (
        <div className="flex flex-col items-start gap-4 bg-card p-6" data-testid="favorites-empty">
          <p className="text-[14px] text-muted-foreground">Você ainda não favoritou nenhum NFT.</p>
          <Button asChild>
            <Link to="/" hash="catalogo">
              Explorar o mercado
            </Link>
          </Button>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-6 md:grid-cols-3" data-testid="favorites-list">
          {details.map((q, i) => (
            <li key={favorites.ids[i]}>{q.data ? <NftCard nft={q.data} /> : <NftCardSkeleton />}</li>
          ))}
        </ul>
      )}
    </AccountLayout>
  )
}
