/**
 * Auditoria Lighthouse (LHCI) — build otimizado servido pelo `vite preview`,
 * cenário padrão dos mocks (MSW ativo, imagens e fontes reais).
 *
 * Uso: `npm run lighthouse` (mobile + desktop) ou
 *      `LH_PRESET=desktop npx lhci autorun --config=lighthouse/lighthouserc.cjs`
 * 3 execuções por página/perfil; o LHCI reporta a mediana ("representative run").
 */
const preset = process.env.LH_PRESET === 'desktop' ? 'desktop' : 'mobile'

module.exports = {
  ci: {
    collect: {
      startServerCommand: 'npm run preview',
      startServerReadyPattern: 'Local',
      url: ['http://localhost:4173/', 'http://localhost:4173/nft/nft-001'],
      numberOfRuns: 3,
      settings: {
        ...(preset === 'desktop' ? { preset: 'desktop' } : {}),
        chromeFlags: '--no-sandbox --headless=new',
        // O service worker do MSW faz parte da entrega: não é desativado.
        disableStorageReset: false,
      },
    },
    assert: {
      assertions: {
        'categories:performance': ['warn', { minScore: 0.9 }],
        'categories:accessibility': ['error', { minScore: 0.95 }],
        'categories:best-practices': ['warn', { minScore: 0.95 }],
        'categories:seo': ['warn', { minScore: 0.9 }],
      },
    },
    upload: {
      target: 'filesystem',
      outputDir: `lighthouse/reports/${preset}`,
      reportFilenamePattern: '%%PATHNAME%%-%%DATETIME%%-report.%%EXTENSION%%',
    },
  },
}
