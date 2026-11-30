import type { Network, NftListParams } from '@/contracts'

/**
 * Fábrica de chaves do TanStack Query.
 * Dados privados ficam sob ['user', userId, ...] → isolamento por usuário e
 * limpeza em logout/troca de usuário com um único removeQueries.
 * Carrinho e cotação são escopados por dono (usuário ou visitante).
 */
export const qk = {
  session: (token: string | null) => ['session', token] as const,
  nfts: {
    all: ['nfts'] as const,
    lists: ['nfts', 'list'] as const,
    list: (params: NftListParams) => ['nfts', 'list', params] as const,
    detail: (id: string) => ['nfts', 'detail', id] as const,
    facets: ['nfts', 'facets'] as const,
  },
  cart: (scope: string) => ['cart', scope] as const,
  quote: (scope: string, network: Network, stage: 'cart' | 'checkout') => ['quote', scope, network, stage] as const,
  user: (userId: string) => ['user', userId] as const,
  favorites: (userId: string) => ['user', userId, 'favorites'] as const,
  order: (userId: string, orderId: string) => ['user', userId, 'orders', orderId] as const,
  pendingOrders: (userId: string) => ['user', userId, 'orders', 'pending'] as const,
  profile: (userId: string) => ['user', userId, 'profile'] as const,
  wallets: (userId: string) => ['user', userId, 'wallets'] as const,
}
