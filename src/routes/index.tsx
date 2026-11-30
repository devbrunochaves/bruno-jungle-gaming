import { createFileRoute } from '@tanstack/react-router'
import { toListParams, validateCatalogSearch, type CatalogSearch } from '@/features/catalog/search'
import { nftListQueryOptions, facetsQueryOptions } from '@/features/catalog/queries'
import { CatalogResults, MobileSearchBar } from '@/features/catalog/Catalog'
import { Filters } from '@/features/catalog/Filters'
import { Blog, FeaturedBanner, Hero, Promos } from '@/features/catalog/HomeSections'

export const Route = createFileRoute('/')({
  validateSearch: validateCatalogSearch,
  loaderDeps: ({ search }) => toListParams(search),
  loader: ({ context, deps }) => {
    // Pré-carrega sem bloquear a navegação: a UI mostra skeletons enquanto isso.
    void context.queryClient.prefetchQuery(nftListQueryOptions(deps))
    void context.queryClient.prefetchQuery(facetsQueryOptions())
  },
  head: () => ({
    meta: [
      { title: 'Kurio — Marketplace de NFTs' },
      { name: 'description', content: 'Descubra e colecione NFTs com curadoria: filtre por coleção, edição e preço e compre com sua carteira.' },
    ],
  }),
  component: HomePage,
})

function HomePage() {
  const search = Route.useSearch()
  return <HomeContent search={search} />
}

export function HomeContent({ search }: { search: CatalogSearch }) {
  return (
    <div className="container-page">
      <MobileSearchBar search={search} />
      <Hero />
      <Promos />
      <section id="catalogo" aria-labelledby="catalog-title" className="mt-10 scroll-mt-6 md:mt-[72px]">
        <h2 id="catalog-title" className="sr-only">
          Catálogo de NFTs
        </h2>
        <div className="flex gap-12">
          <aside className="hidden w-[310px] shrink-0 flex-col gap-6 lg:flex" aria-label="Filtros e destaque">
            <Filters search={search} />
            <FeaturedBanner />
          </aside>
          <CatalogResults search={search} />
        </div>
      </section>
      <Blog />
    </div>
  )
}
