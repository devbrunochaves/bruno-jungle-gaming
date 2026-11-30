import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useState, type ReactNode } from 'react'
import type { NftSort, NftTab } from '@/contracts'
import { NativeSelect } from '@/components/ui/native-select'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { ErrorState } from '@/components/layout/ErrorState'
import { IconFilter, IconSearch } from '@/components/icons'
import { nftListQueryOptions } from './queries'
import { activeFilterCount, PAGE_SIZE, SORTS, TABS, toListParams, type CatalogSearch } from './search'
import { NftCard, NftCardSkeleton } from './NftCard'
import { Pagination } from './Pagination'
import { Filters } from './Filters'
import { cn } from '@/lib/utils'

export function FiltersSheet({ search, children }: { search: CatalogSearch; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>{children}</SheetTrigger>
      <SheetContent side="left" aria-describedby="filters-desc" className="p-0 pt-12">
        <SheetTitle className="sr-only">Filtros</SheetTitle>
        <SheetDescription id="filters-desc" className="sr-only">
          Refine o catálogo por coleção, faixa de preço e rede.
        </SheetDescription>
        <Filters search={search} onApplied={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  )
}

/** Barra de busca + filtros do topo no mobile (frame Mobile / Início). */
export function MobileSearchBar({ search }: { search: CatalogSearch }) {
  const navigate = useNavigate()
  const [value, setValue] = useState(search.q ?? '')
  const count = activeFilterCount(search)
  return (
    <div className="mt-4 flex gap-2 md:hidden">
      <form
        role="search"
        className="relative flex-1"
        onSubmit={(e) => {
          e.preventDefault()
          navigate({ to: '/', search: (prev) => ({ ...prev, q: value.trim() || undefined, page: undefined }), hash: 'catalogo' })
        }}
      >
        <label htmlFor="mobile-search" className="sr-only">
          Explorar coleções
        </label>
        <IconSearch aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" />
        <input
          id="mobile-search"
          type="search"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Explorar coleções"
          className="h-11 w-full rounded-[12px] bg-card pr-3 pl-10 text-[14px] text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
        />
      </form>
      <FiltersSheet search={search}>
        <button type="button" className="relative grid size-11 place-items-center rounded-[12px] bg-primary text-ink" aria-label={`Filtros${count ? ` (${count} ativos)` : ''}`}>
          <IconFilter />
          {count > 0 && <span aria-hidden="true" className="absolute -top-1 -right-1 grid size-5 place-items-center rounded-full bg-foreground text-[10px] font-bold text-ink">{count}</span>}
        </button>
      </FiltersSheet>
    </div>
  )
}

/** Grid de 3 colunas no desktop; 2 colunas escalonadas no mobile (frame Mobile / Início). */
const GRID = 'grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-3 md:gap-x-[34px] md:gap-y-[50px]'
const STAGGER = 'max-md:even:translate-y-8'

export function CatalogResults({ search }: { search: CatalogSearch }) {
  const navigate = useNavigate()
  const params = toListParams(search)
  const query = useQuery(nftListQueryOptions(params))
  const tab = search.tab ?? 'all'
  const filterCount = activeFilterCount(search)

  const setTab = (t: NftTab) => navigate({ to: '/', search: (prev) => ({ ...prev, tab: t === 'all' ? undefined : t, page: undefined }) })
  const setSort = (s: NftSort) => navigate({ to: '/', search: (prev) => ({ ...prev, sort: s === 'recent' ? undefined : s, page: undefined }) })
  const isRefreshing = query.isFetching && !query.isPending

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div role="group" aria-label="Categorias" className="-mx-1 flex gap-5 overflow-x-auto px-1 pb-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={tab === t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                'shrink-0 border-b-[3px] pb-0.5 text-[16px] font-bold whitespace-nowrap transition-colors',
                tab === t.id ? 'border-accent text-accent' : 'border-transparent text-foreground hover:text-accent',
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <FiltersSheet search={search}>
            <Button variant="outline" size="sm" className="hidden md:inline-flex lg:hidden">
              <IconFilter /> Filtros{filterCount ? ` (${filterCount})` : ''}
            </Button>
          </FiltersSheet>
          <label htmlFor="sort" className="ml-auto shrink-0 text-[16px] text-foreground">
            Ordenar por:
          </label>
          <NativeSelect id="sort" value={search.sort ?? 'recent'} onChange={(e) => setSort(e.target.value as NftSort)} className="h-9 min-w-[230px] border-0 bg-transparent pl-1 text-[16px] text-foreground">
            {SORTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>

      {search.q && (
        <div className="flex flex-wrap items-center gap-2 text-[14px] text-muted-foreground">
          Resultados para <strong className="text-foreground">“{search.q}”</strong>
          <Button variant="link" size="sm" onClick={() => navigate({ to: '/', search: (prev) => ({ ...prev, q: undefined, page: undefined }) })}>
            Limpar busca
          </Button>
        </div>
      )}

      <div aria-busy={query.isFetching} aria-live="polite" className="sr-only" data-testid="results-status">
        {query.isPending ? 'Carregando NFTs…' : query.data ? `${query.data.total} NFTs encontrados. Página ${query.data.page} de ${query.data.totalPages}.` : ''}
      </div>

      {query.isPending ? (
        <ul className={GRID} aria-hidden="true">
          {Array.from({ length: PAGE_SIZE }, (_, i) => (
            <li key={i} className={STAGGER}>
              <NftCardSkeleton />
            </li>
          ))}
        </ul>
      ) : query.isError && !query.data ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} title="Não foi possível carregar o catálogo" />
      ) : query.data && query.data.items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-border-soft bg-card px-6 py-14 text-center" data-testid="empty-state">
          <h2 className="text-[18px] font-bold">Nenhum NFT encontrado</h2>
          <p className="max-w-sm text-[14px] leading-[22px] text-muted-foreground">Tente remover filtros ou buscar por outro termo.</p>
          {(filterCount > 0 || search.q || tab !== 'all') && (
            <Button variant="outline" onClick={() => navigate({ to: '/', search: {} })}>
              Limpar busca e filtros
            </Button>
          )}
        </div>
      ) : (
        query.data && (
          <>
            {query.isError && (
              <p role="alert" className="rounded-md border border-border-soft bg-surface-dark px-4 py-2 text-[13px] text-muted-foreground">
                Não foi possível atualizar a lista. Exibindo os últimos dados carregados.{' '}
                <button type="button" className="text-accent underline" onClick={() => query.refetch()}>
                  Tentar novamente
                </button>
              </p>
            )}
            <ul
              className={cn(GRID, 'transition-opacity', isRefreshing && 'opacity-60')}
              data-testid="nft-grid"
              aria-label="NFTs"
            >
              {query.data.items.map((nft, i) => (
                <li key={nft.id} className={STAGGER}>
                  <NftCard nft={nft} priority={i < 3} />
                </li>
              ))}
            </ul>
            <div className="mt-6 flex flex-col items-center justify-between gap-4 sm:flex-row">
              <p className="text-[13px] text-muted-foreground">
                {query.data.total} {query.data.total === 1 ? 'NFT' : 'NFTs'} · página {query.data.page} de {query.data.totalPages}
              </p>
              <Pagination page={query.data.page} totalPages={query.data.totalPages} />
            </div>
          </>
        )
      )}
    </div>
  )
}
