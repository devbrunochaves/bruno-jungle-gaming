import { HttpResponse } from 'msw'
import Big from 'big.js'
import type { CatalogFacets, EditionKind, Network, Nft, NftSort, NftSummary, NftTab, Paginated } from '@/contracts'
import { NETWORKS } from '@/contracts'
import { CATEGORIES } from '../fixtures'
import { db } from '../db'
import { apiError } from '../http'
import { route } from './route'

const EDITION_LABELS: Record<EditionKind, string> = { unique: '1/1', 'limited-10': '1/10', 'limited-50': '1/50', open: 'Aberta' }

export function toSummary(n: Nft): NftSummary {
  return {
    id: n.id,
    tokenId: n.tokenId,
    name: n.name,
    collection: n.collection,
    category: n.category,
    network: n.network,
    image: n.image,
    price: n.price,
    compareAtPrice: n.compareAtPrice,
    categories: n.categories,
    rating: n.rating,
    available: n.available,
    listedAt: n.listedAt,
    version: n.version,
  }
}

function normalize(text: string) {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

export const nftHandlers = [
  route('get', '/nfts/facets', () => {
    const nfts = db().nfts
    const collections = new Map<string, number>()
    for (const n of nfts) collections.set(n.collection, (collections.get(n.collection) ?? 0) + 1)
    const kinds: EditionKind[] = ['unique', 'limited-10', 'limited-50', 'open']
    const prices = nfts.map((n) => new Big(n.price))
    const facets: CatalogFacets = {
      categories: CATEGORIES.map((name) => ({ name, count: nfts.filter((n) => n.category === name).length })),
      networks: NETWORKS.map((n) => ({ id: n.id, label: n.label, count: nfts.filter((x) => x.network === n.id).length })),
      collections: [...collections].map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name)),
      editions: kinds.map((kind) => ({ kind, label: EDITION_LABELS[kind], count: nfts.filter((n) => n.editions.some((e) => e.kind === kind && e.available > 0)).length })),
      priceRange: {
        min: prices.length ? prices.reduce((a, b) => (a.lt(b) ? a : b)).toString() : '0',
        max: prices.length ? prices.reduce((a, b) => (a.gt(b) ? a : b)).toString() : '0',
      },
    }
    return HttpResponse.json(facets)
  }),

  route('get', '/nfts', ({ request }) => {
    const url = new URL(request.url)
    const q = normalize(url.searchParams.get('q') ?? '').trim()
    const tab = (url.searchParams.get('tab') ?? 'all') as NftTab
    const collections = url.searchParams.getAll('collection')
    const categories = url.searchParams.getAll('category')
    const networks = url.searchParams.getAll('network') as Network[]
    const editions = url.searchParams.getAll('edition') as EditionKind[]
    const minPrice = url.searchParams.get('minPrice')
    const maxPrice = url.searchParams.get('maxPrice')
    const onlyAvailable = url.searchParams.get('onlyAvailable') === 'true'
    const sort = (url.searchParams.get('sort') ?? 'recent') as NftSort
    const page = Math.max(1, Number(url.searchParams.get('page') ?? 1) || 1)
    const pageSize = Math.min(48, Math.max(1, Number(url.searchParams.get('pageSize') ?? 9) || 9))

    const validNumber = (v: string | null) => v === null || /^\d+(\.\d+)?$/.test(v)
    if (!validNumber(minPrice) || !validNumber(maxPrice)) {
      return apiError(422, 'VALIDATION_ERROR', 'Faixa de preço inválida.', { fieldErrors: { minPrice: 'Valor inválido' } })
    }

    let items = db().nfts.filter((n) => {
      if (q && !normalize(`${n.name} ${n.collection} ${n.category} ${n.creator} ${n.tokenId}`).includes(q)) return false
      if (tab !== 'all' && !n.categories.includes(tab)) return false
      if (collections.length && !collections.includes(n.collection)) return false
      if (categories.length && !categories.includes(n.category)) return false
      if (networks.length && !networks.includes(n.network)) return false
      if (editions.length && !n.editions.some((e) => editions.includes(e.kind) && e.available > 0)) return false
      if (minPrice && new Big(n.price).lt(minPrice)) return false
      if (maxPrice && new Big(n.price).gt(maxPrice)) return false
      if (onlyAvailable && n.available === 0) return false
      return true
    })

    const byPrice = (a: Nft, b: Nft) => new Big(a.price).cmp(b.price)
    switch (sort) {
      case 'price-asc':
        items = items.sort((a, b) => byPrice(a, b) || a.id.localeCompare(b.id))
        break
      case 'price-desc':
        items = items.sort((a, b) => byPrice(b, a) || a.id.localeCompare(b.id))
        break
      case 'name':
        items = items.sort((a, b) => a.name.localeCompare(b.name))
        break
      case 'rating':
        items = items.sort((a, b) => b.rating - a.rating || a.id.localeCompare(b.id))
        break
      default:
        items = items.sort((a, b) => b.listedAt.localeCompare(a.listedAt))
    }

    const total = items.length
    const totalPages = Math.max(1, Math.ceil(total / pageSize))
    const pageItems = items.slice((page - 1) * pageSize, page * pageSize).map(toSummary)
    return HttpResponse.json<Paginated<NftSummary>>({ items: pageItems, page, pageSize, total, totalPages })
  }),

  route<{ id: string }>('get', '/nfts/:id', ({ params }) => {
    const nft = db().nfts.find((n) => n.id === params.id)
    if (!nft) return apiError(404, 'NOT_FOUND', 'NFT não encontrado.')
    return HttpResponse.json<Nft>(nft)
  }),
]
