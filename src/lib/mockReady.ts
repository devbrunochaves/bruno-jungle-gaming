/**
 * Sinal de prontidão da camada de mocks.
 * O app renderiza imediatamente (melhor LCP); requisições REST e a conexão
 * Socket.IO aguardam o MSW estar ativo antes de sair.
 */
let resolveReady: () => void = () => {}
export const mocksReady: Promise<void> =
  import.meta.env.VITE_ENABLE_MOCKS === 'false'
    ? Promise.resolve()
    : new Promise<void>((r) => {
        resolveReady = r
      })

export function markMocksReady() {
  resolveReady()
}
