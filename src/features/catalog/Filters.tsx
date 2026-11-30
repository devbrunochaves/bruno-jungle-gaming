import { useEffect, useId, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import type { Network } from '@/contracts'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { facetsQueryOptions } from './queries'
import { activeFilterCount, type CatalogSearch } from './search'
import { cn } from '@/lib/utils'

function toggle<T>(list: T[] | undefined, value: T): T[] | undefined {
  const set = new Set(list ?? [])
  if (set.has(value)) set.delete(value)
  else set.add(value)
  return set.size ? [...set] : undefined
}

const fmt = (v: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <h2 id={id} className="text-[18px] leading-none font-bold">
        {title}
      </h2>
      {children}
    </section>
  )
}

function OptionList({ items, selected, onToggle, label }: { items: { id: string; label: string; count: number }[]; selected: string[]; onToggle: (id: string) => void; label: string }) {
  return (
    <ul className="flex flex-col" aria-label={label}>
      {items.map((it) => {
        const on = selected.includes(it.id)
        return (
          <li key={it.id}>
            <button
              type="button"
              aria-pressed={on}
              onClick={() => onToggle(it.id)}
              className={cn('flex w-full items-center justify-between rounded-[2px] py-2 pr-3 pl-3 text-left text-[15px] transition-colors hover:text-accent', on ? 'text-accent' : 'text-muted-foreground')}
            >
              <span className="flex items-center gap-2">
                {on && <span aria-hidden="true" className="size-1.5 rounded-full bg-accent" />}
                {it.label}
              </span>
              <span className="font-bold">({it.count})</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/**
 * Filtros combináveis (Coleções, Faixa de preço, Rede).
 * Toda alteração vai para a URL e reinicia a paginação.
 */
export function Filters({ search, onApplied }: { search: CatalogSearch; onApplied?: () => void }) {
  const navigate = useNavigate()
  const facets = useQuery(facetsQueryOptions())
  const minBound = Math.floor(Number(facets.data?.priceRange.min ?? 0) * 100) / 100
  const maxBound = Math.ceil(Number(facets.data?.priceRange.max ?? 10) * 100) / 100
  const [range, setRange] = useState<[number, number]>([Number(search.min ?? minBound), Number(search.max ?? maxBound)])
  const minId = useId()
  const maxId = useId()

  useEffect(() => {
    setRange([Number(search.min ?? minBound), Number(search.max ?? maxBound)])
  }, [search.min, search.max, minBound, maxBound])

  const update = (patch: Partial<CatalogSearch>) => {
    navigate({ to: '/', search: (prev) => ({ ...prev, ...patch, page: undefined }) })
    onApplied?.()
  }
  const count = activeFilterCount(search)
  const span = Math.max(0.01, maxBound - minBound)
  const pct = (v: number) => ((v - minBound) / span) * 100

  return (
    <div className="flex flex-col gap-8 bg-card p-5" data-testid="filters">
      <Section title="Coleções">
        {facets.isPending ? (
          <div className="flex flex-col gap-3" aria-hidden="true">
            {Array.from({ length: 9 }, (_, i) => (
              <Skeleton key={i} className="h-6 w-full" />
            ))}
          </div>
        ) : (
          <OptionList
            label="Coleções"
            items={facets.data?.categories.map((c) => ({ id: c.name, label: c.name, count: c.count })) ?? []}
            selected={search.category ?? []}
            onToggle={(id) => update({ category: toggle(search.category, id) })}
          />
        )}
      </Section>

      <Section title="Faixa de preço">
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            const [lo, hi] = range
            update({ min: lo > minBound ? lo.toFixed(2) : undefined, max: hi < maxBound ? hi.toFixed(2) : undefined })
          }}
        >
          <div className="relative mx-3 h-6">
            <div className="absolute top-1/2 h-[3px] w-full -translate-y-1/2 rounded bg-border-soft" />
            <div className="absolute top-1/2 h-[3px] -translate-y-1/2 rounded bg-primary" style={{ left: `${pct(range[0])}%`, right: `${100 - pct(range[1])}%` }} />
            <label htmlFor={minId} className="sr-only">
              Preço mínimo em ETH
            </label>
            <input
              id={minId}
              type="range"
              className="range-thumb pointer-events-none absolute inset-0 w-full appearance-none bg-transparent"
              min={minBound}
              max={maxBound}
              step={0.01}
              value={range[0]}
              disabled={facets.isPending}
              aria-valuetext={`${fmt(range[0])} ETH`}
              onChange={(e) => setRange(([, hi]) => [Math.min(Number(e.target.value), hi), hi])}
            />
            <label htmlFor={maxId} className="sr-only">
              Preço máximo em ETH
            </label>
            <input
              id={maxId}
              type="range"
              className="range-thumb pointer-events-none absolute inset-0 w-full appearance-none bg-transparent"
              min={minBound}
              max={maxBound}
              step={0.01}
              value={range[1]}
              disabled={facets.isPending}
              aria-valuetext={`${fmt(range[1])} ETH`}
              onChange={(e) => setRange(([lo]) => [lo, Math.max(Number(e.target.value), lo)])}
            />
          </div>
          <p className="px-3 text-[14px]" aria-live="polite">
            Preço: {fmt(range[0])} - {fmt(range[1])} ETH
          </p>
          <Button type="submit" size="sm" className="ml-3 self-start px-3 text-[16px]">
            Aplicar
          </Button>
        </form>
      </Section>

      <Section title="Rede">
        {facets.isPending ? (
          <Skeleton className="h-24 w-full" />
        ) : (
          <OptionList
            label="Rede"
            items={facets.data?.networks.map((n) => ({ id: n.id, label: n.label, count: n.count })) ?? []}
            selected={search.network ?? []}
            onToggle={(id) => update({ network: toggle<Network>(search.network, id as Network) })}
          />
        )}
      </Section>

      {count > 0 && (
        <Button variant="outline" size="sm" onClick={() => update({ category: undefined, network: undefined, collection: undefined, min: undefined, max: undefined, available: undefined })}>
          Limpar filtros ({count})
        </Button>
      )}
    </div>
  )
}
