import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { markMocksReady } from './lib/mockReady'
import './index.css'

// Camada de mocks (MSW) ativada por configuração — também no build de demonstração.
// Ela sobe em paralelo à interface: o app pinta logo e as chamadas aguardam `mocksReady`.
if (import.meta.env.VITE_ENABLE_MOCKS !== 'false') {
  // `?scenario=` é só da camada de mocks: sai da URL antes de o router lê-la,
  // para não vazar em `redirect` (o que reiniciaria o cenário após o login).
  const url = new URL(window.location.href)
  const scenario = url.searchParams.get('scenario')
  if (scenario !== null) {
    url.searchParams.delete('scenario')
    window.history.replaceState(window.history.state, '', url.toString())
  }
  import('./mocks/browser')
    .then(({ startMocks }) => startMocks(scenario))
    .then(markMocksReady)
    .catch((err) => {
      console.error('Falha ao iniciar os mocks', err)
      markMocksReady()
    })
}

import('./app/App').then(({ App }) => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
