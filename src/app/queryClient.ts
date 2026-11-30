import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { isApiError } from '@/api/client'

/**
 * Política de cache e retries (documentada no ARCHITECTURE.md):
 * - staleTime 30s: catálogo muda pouco e o Socket.IO empurra alterações relevantes.
 * - Queries: até 2 novas tentativas apenas para falhas transitórias (rede, timeout, 5xx),
 *   com backoff exponencial. Erros 4xx não são repetidos.
 * - Mutations: sem retry automático (evita efeitos duplicados). A criação de pedido
 *   tem retry próprio, seguro por idempotência.
 */
export function createQueryClient() {
  return new QueryClient({
    queryCache: new QueryCache(),
    mutationCache: new MutationCache(),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        refetchOnWindowFocus: true,
        retry: (failureCount, error) => isApiError(error) && error.isTransient && failureCount < 2,
        retryDelay: (attempt) => Math.min(800 * 2 ** attempt, 4000),
      },
      mutations: { retry: false },
    },
  })
}
