import { keepPreviousData, queryOptions, replaceEqualDeep } from '@tanstack/react-query'
import type { Nft, NftListParams, NftSummary, Paginated } from '@/contracts'
import { api } from '@/api/endpoints'
import { qk } from '@/app/queryKeys'
import { keepNewer } from '@/features/realtime/versions'

export const nftListQueryOptions = (params: NftListParams) =>
  queryOptions({
    queryKey: qk.nfts.list(params),
    // O `signal` cancela a requisição quando os parâmetros mudam: respostas
    // obsoletas nunca sobrescrevem a consulta atual (cada chave tem seu cache).
    queryFn: ({ signal }) => api.nfts.list(params, { signal }),
    placeholderData: keepPreviousData,
    structuralSharing: (old, next) => replaceEqualDeep(old, keepNewerItems(old as Paginated<NftSummary> | undefined, next as Paginated<NftSummary>)),
  })

export const nftDetailQueryOptions = (id: string) =>
  queryOptions({
    queryKey: qk.nfts.detail(id),
    queryFn: ({ signal }) => api.nfts.detail(id, { signal }),
    // Uma resposta REST que saiu antes de um evento do socket pode chegar depois dele:
    // nunca troca um NFT por uma versão mais antiga.
    structuralSharing: (old, next) => replaceEqualDeep(old, keepNewer(old as Nft | undefined, next as Nft)),
  })

/** Mesma regra para listas: cada item mantém a versão mais nova que o cache já tem. */
function keepNewerItems(old: Paginated<NftSummary> | undefined, next: Paginated<NftSummary>): Paginated<NftSummary> {
  if (!old) return next
  const known = new Map(old.items.map((n) => [n.id, n]))
  return {
    ...next,
    items: next.items.map((n) => {
      return keepNewer(known.get(n.id), n)
    }),
  }
}

export const facetsQueryOptions = () =>
  queryOptions({
    queryKey: qk.nfts.facets,
    queryFn: ({ signal }) => api.nfts.facets({ signal }),
    staleTime: 5 * 60_000,
  })
