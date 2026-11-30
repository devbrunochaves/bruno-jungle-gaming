/**
 * Configuração de cenários e condições de rede do mock.
 *
 * - Selecionável por `?scenario=<id>` na URL (persistido), pelo painel de mocks
 *   ou por `POST /api/__mock/config` (usado pelos testes Playwright).
 * - Determinística: latências vêm de um PRNG com seed fixa, então a mesma
 *   sequência de requisições produz os mesmos atrasos.
 */

export type FaultType = 'http' | 'network' | 'timeout'

export interface FaultRule {
  /** Método HTTP ou '*' */
  method: string
  /** Prefixo do caminho da API, ex.: '/api/favorites' */
  path: string
  /** Casa apenas o caminho exato (sem subrecursos como /api/nfts/facets). */
  exact?: boolean
  type: FaultType
  status?: number
  code?: string
  message?: string
  /** Quantas vezes a falha ocorre (undefined = sempre). */
  times?: number
  /** Atraso antes da resposta (timeout simula resposta lenta além do limite do cliente). */
  delayMs?: number
}

export interface MockConfig {
  scenario: ScenarioId
  latency: { min: number; max: number }
  seed: number
  faults: FaultRule[]
  /** Tempo até o pagamento de um pedido pendente ser resolvido. */
  paymentDelayMs: number
  paymentOutcome: 'confirm' | 'decline'
  /** Primeira criação de pedido responde após o timeout do cliente (o pedido é criado). */
  orderCreateTimeout: boolean
  /** Altera preço do 1º item do carrinho quando a cotação do checkout for solicitada. */
  priceChangeOnCheckout: boolean
  /** Esgota a edição do 1º item do carrinho quando a cotação do checkout for solicitada. */
  soldOutOnCheckout: boolean
  /** Conexão de carteira é recusada. */
  walletRejects: boolean
  /** Duração da sessão em ms. */
  sessionTtlMs: number
}

export type ScenarioId =
  | 'default'
  | 'empty'
  | 'slow'
  | 'flaky'
  | 'offline'
  | 'server-error'
  | 'session-expired'
  | 'register-conflict'
  | 'favorites-failure'
  | 'price-change'
  | 'sold-out'
  | 'order-timeout'
  | 'payment-declined'
  | 'wallet-rejected'

export const SCENARIOS: { id: ScenarioId; label: string; description: string }[] = [
  { id: 'default', label: 'Padrão', description: 'Latência curta (150–400 ms), tudo funcionando.' },
  { id: 'empty', label: 'Catálogo vazio', description: 'Listagem e destaques sem resultados.' },
  { id: 'slow', label: 'Rede lenta', description: 'Latência de 1,5–3 s em todas as chamadas.' },
  { id: 'flaky', label: 'Latência variável', description: 'Latência 50–2.500 ms: respostas chegam fora de ordem.' },
  { id: 'offline', label: 'Sem conexão', description: 'A listagem do catálogo falha com erro de rede (esgota os retries automáticos); a nova tentativa manual recupera.' },
  { id: 'server-error', label: 'Erro 5xx', description: 'A listagem do catálogo responde 503 (esgota os retries automáticos); a nova tentativa manual recupera.' },
  { id: 'session-expired', label: 'Sessão expira', description: 'Sessões duram 45 segundos.' },
  { id: 'register-conflict', label: 'Conflito de cadastro', description: 'Cadastro sempre responde 409 (e-mail em uso).' },
  { id: 'favorites-failure', label: 'Falha em favoritos', description: 'A próxima inclusão/remoção de favorito falha com 500 (rollback).' },
  { id: 'price-change', label: 'Preço muda no checkout', description: 'Ao abrir o pagamento, o preço do 1º item sobe e um evento nft.updated é emitido.' },
  { id: 'sold-out', label: 'Edição esgota no checkout', description: 'Ao abrir o pagamento, a edição do 1º item esgota.' },
  { id: 'order-timeout', label: 'Timeout após criar pedido', description: 'O pedido é criado mas a 1ª resposta excede o timeout; a nova tentativa recupera o mesmo pedido.' },
  { id: 'payment-declined', label: 'Pagamento recusado', description: 'Pedidos pendentes são recusados pela simulação.' },
  { id: 'wallet-rejected', label: 'Carteira recusa conexão', description: 'A conexão da carteira é recusada pelo usuário simulado.' },
]

const BASE: MockConfig = {
  scenario: 'default',
  latency: { min: 150, max: 400 },
  seed: 42,
  faults: [],
  paymentDelayMs: 2500,
  paymentOutcome: 'confirm',
  orderCreateTimeout: false,
  priceChangeOnCheckout: false,
  soldOutOnCheckout: false,
  walletRejects: false,
  sessionTtlMs: 1000 * 60 * 60 * 8,
}

export function presetFor(id: ScenarioId): MockConfig {
  const c: MockConfig = { ...BASE, faults: [], scenario: id }
  switch (id) {
    case 'slow':
      c.latency = { min: 1500, max: 3000 }
      break
    case 'flaky':
      c.latency = { min: 50, max: 2500 }
      break
    case 'offline':
      // 6 falhas: a listagem e o destaque (3 tentativas cada, com retries) falham; a nova tentativa manual recupera.
      c.faults = [{ method: 'GET', path: '/api/nfts', exact: true, type: 'network', times: 6 }]
      break
    case 'server-error':
      c.faults = [{ method: 'GET', path: '/api/nfts', exact: true, type: 'http', status: 503, code: 'SERVICE_UNAVAILABLE', message: 'Serviço temporariamente indisponível.', times: 6 }]
      break
    case 'session-expired':
      c.sessionTtlMs = 45_000
      break
    case 'register-conflict':
      c.faults = [{ method: 'POST', path: '/api/auth/register', type: 'http', status: 409, code: 'EMAIL_TAKEN', message: 'Este e-mail já está em uso.' }]
      break
    case 'favorites-failure':
      c.faults = [
        { method: 'PUT', path: '/api/favorites', type: 'http', status: 500, code: 'INTERNAL_ERROR', message: 'Não foi possível salvar o favorito.', times: 1 },
        { method: 'DELETE', path: '/api/favorites', type: 'http', status: 500, code: 'INTERNAL_ERROR', message: 'Não foi possível remover o favorito.', times: 1 },
      ]
      break
    case 'price-change':
      c.priceChangeOnCheckout = true
      break
    case 'sold-out':
      c.soldOutOnCheckout = true
      break
    case 'order-timeout':
      c.orderCreateTimeout = true
      break
    case 'payment-declined':
      c.paymentOutcome = 'decline'
      break
    case 'wallet-rejected':
      c.walletRejects = true
      break
  }
  return c
}

/* ------------------------------------------------------------- PRNG */

export function createRng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
