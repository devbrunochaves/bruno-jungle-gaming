import { setupWorker } from 'msw/browser'
import { handlers } from './handlers'
import { initDb } from './db'
import { SCENARIOS, type ScenarioId } from './config'
import { resumePendingOrders } from './services'

/**
 * Inicializa a camada de mocks (ativada por VITE_ENABLE_MOCKS).
 * `?scenario=<id>` na URL (lido em main.tsx) reinicia o banco no cenário indicado.
 */
export async function startMocks(requested: string | null) {
  const valid = requested && SCENARIOS.some((s) => s.id === requested) ? (requested as ScenarioId) : null
  await initDb(valid)
  const worker = setupWorker(...handlers)
  await worker.start({
    onUnhandledRequest: 'bypass',
    quiet: import.meta.env.PROD,
    serviceWorker: { url: `${import.meta.env.BASE_URL}mockServiceWorker.js` },
  })
  resumePendingOrders()
  return worker
}
