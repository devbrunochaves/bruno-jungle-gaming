import { defineConfig, devices } from '@playwright/test'

/**
 * Testes E2E executados contra o build de produção servido pelo `vite preview`,
 * com a camada de mocks (MSW) ativa — mesmo artefato do deploy de demonstração.
 *
 * - Cada teste roda em um contexto novo (localStorage/sessionStorage limpos) e
 *   reinicia o banco do mock com `?scenario=<id>` → estado isolado e determinístico.
 * - Relatório HTML + traces/vídeos apenas nas falhas.
 * - PW_CHROMIUM_PATH permite usar um Chromium já instalado (CI/containers).
 */
const PORT = 4173
const executablePath = process.env.PW_CHROMIUM_PATH || undefined

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  timeout: 60_000,
  expect: {
    timeout: 10_000,
    toHaveScreenshot: { maxDiffPixelRatio: 0.02, animations: 'disabled', caret: 'hide' },
  },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  snapshotPathTemplate: '{testDir}/__screenshots__/{testFilePath}/{projectName}-{platform}/{arg}{ext}',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: process.env.PW_VIDEO === 'off' ? 'off' : 'retain-on-failure',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    launchOptions: { executablePath },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    {
      name: 'mobile',
      use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } },
      // No mobile rodam os fluxos principais + regressão visual.
      testMatch: [/catalog\.spec/, /purchase\.spec/, /cart\.spec/, /visual\.spec/, /detail\.spec/],
    },
  ],
  webServer: {
    command: `npm run build && npm run preview`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
})
