import type { Network, NftListParams, NftSort, NftTab } from '@/contracts'

/**
 * Estado do catálogo na URL, validado pelo TanStack Router.
 * Sobrevive a refresh e navegação pelo histórico. Valores inválidos são descartados.
 * (Validador próprio, sem zod, para manter o bundle inicial enxuto.)
 */
const SORT_IDS = ['recent', 'price-asc', 'price-desc', 'name', 'rating'] as const
const TAB_IDS = ['all', 'new', 'trending'] as const
const NETWORK_IDS = ['ethereum', 'polygon', 'solana'] as const

const list = (v: unknown): string[] | undefined => {
  const arr = Array.isArray(v) ? v : typeof v === 'string' ? v.split(',') : []
  const out = arr.map((x) => String(x).trim()).filter(Boolean)
  return out.length ? out : undefined
}
const decimal = (v: unknown): string | undefined => {
  const s = v === undefined || v === null ? '' : String(v)
  return /^\d+(\.\d+)?$/.test(s) ? s : undefined
}
const oneOf = <T extends string>(values: readonly T[], v: unknown): T | undefined => (values as readonly unknown[]).includes(v) ? (v as T) : undefined

export interface CatalogSearch {
  q?: string
  tab?: NftTab
  category?: string[]
  network?: Network[]
  collection?: string[]
  min?: string
  max?: string
  available?: true
  sort?: NftSort
  page?: number
}

export function validateCatalogSearch(raw: Record<string, unknown>): CatalogSearch {
  const q = typeof raw.q === 'string' ? raw.q.trim().slice(0, 80) : typeof raw.q === 'number' ? String(raw.q) : undefined
  const page = Number(raw.page)
  return {
    q: q || undefined,
    tab: oneOf(TAB_IDS, raw.tab),
    category: list(raw.category),
    network: list(raw.network)?.filter((n): n is Network => (NETWORK_IDS as readonly string[]).includes(n)),
    collection: list(raw.collection),
    min: decimal(raw.min),
    max: decimal(raw.max),
    available: raw.available === true || raw.available === 'true' ? true : undefined,
    sort: oneOf(SORT_IDS, raw.sort),
    page: Number.isInteger(page) && page >= 1 && page <= 999 ? page : undefined,
  }
}

export const SORTS: { id: NftSort; label: string }[] = [
  { id: 'recent', label: 'Listados recentemente' },
  { id: 'price-asc', label: 'Menor preço' },
  { id: 'price-desc', label: 'Maior preço' },
  { id: 'rating', label: 'Mais bem avaliados' },
  { id: 'name', label: 'Nome (A–Z)' },
]

export const TABS: { id: NftTab; label: string }[] = [
  { id: 'all', label: 'Todos os NFTs' },
  { id: 'new', label: 'Novos lançamentos' },
  { id: 'trending', label: 'Em alta' },
]

export const PAGE_SIZE = 9

export function toListParams(s: CatalogSearch): NftListParams {
  return {
    q: s.q || undefined,
    tab: s.tab ?? 'all',
    categories: s.category?.length ? [...s.category].sort() : undefined,
    networks: s.network?.length ? [...s.network].sort() : undefined,
    collections: s.collection?.length ? [...s.collection].sort() : undefined,
    minPrice: s.min,
    maxPrice: s.max,
    onlyAvailable: s.available || undefined,
    sort: s.sort ?? 'recent',
    page: s.page ?? 1,
    pageSize: PAGE_SIZE,
  }
}

export function activeFilterCount(s: CatalogSearch) {
  return (s.category?.length ?? 0) + (s.network?.length ?? 0) + (s.collection?.length ?? 0) + (s.min ? 1 : 0) + (s.max ? 1 : 0) + (s.available ? 1 : 0)
}
