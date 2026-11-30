import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import type { NftListParams } from '@/contracts'
import { api } from '@/api/endpoints'
import { qk } from '@/app/queryKeys'
import { observeVersion } from '@/features/realtime/versions'

export const nftListQueryOptions = (params: NftListParams) =>
  queryOptions({
    queryKey: qk.nfts.list(params),
    // O `signal` cancela a requisição quando os parâmetros mudam: respostas
    // obsoletas nunca sobrescrevem a consulta atual (cada chave tem seu cache).
    queryFn: async ({ signal }) => {
      const page = await api.nfts.list(params, { signal })
      page.items.forEach((n) => observeVersion('nft', n.id, n.version))
      return page
    },
    placeholderData: keepPreviousData,
  })

export const nftDetailQueryOptions = (id: string) =>
  queryOptions({
    queryKey: qk.nfts.detail(id),
    queryFn: async ({ signal }) => {
      const nft = await api.nfts.detail(id, { signal })
      observeVersion('nft', nft.id, nft.version)
      return nft
    },
  })

export const facetsQueryOptions = () =>
  queryOptions({
    queryKey: qk.nfts.facets,
    queryFn: ({ signal }) => api.nfts.facets({ signal }),
    staleTime: 5 * 60_000,
  })
