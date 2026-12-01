import { test as base, expect, type Page } from '@playwright/test'

export type Scenario =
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

export const USERS = {
  nova: { email: 'nova@kurio.test', password: 'Kurio@2026', name: 'Nova Sato' },
  rafa: { email: 'rafa@kurio.test', password: 'Kurio@2026', name: 'Rafa Lima' },
}

/** Chamadas ao "servidor" simulado. Passam pelo MSW (fetch dentro da página). */
export class MockServer {
  constructor(private readonly page: Page) {}

  private post(path: string, body: unknown = {}, method = 'POST') {
    return this.page.evaluate(
      async ([p, b, m]) => {
        const res = await fetch(`/api/__mock${p}`, { method: m as string, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) })
        return res.json()
      },
      [path, body, method] as const,
    )
  }

  config(patch: Record<string, unknown>) {
    return this.post('/config', patch, 'PATCH')
  }
  /** Latência zero: deixa os testes rápidos e determinísticos. */
  fast() {
    return this.config({ latency: { min: 0, max: 0 } })
  }
  bumpCartItemPrice() {
    return this.post('/cart-items/bump-price')
  }
  updateNft(nftId: string, editionId: string, patch: { price?: string; available?: number }) {
    return this.post(`/nfts/${nftId}`, { editionId, ...patch })
  }
  dropSocket(downtimeMs = 0) {
    return this.post('/socket/drop', { downtimeMs })
  }
  replayLastEvent(type?: 'nft.updated' | 'order.updated') {
    return this.post('/socket/replay', { type })
  }
  sendStaleEvent(type?: 'nft.updated' | 'order.updated') {
    return this.post('/socket/stale', { type })
  }
  expireSessions() {
    return this.post('/sessions/expire')
  }
  state(): Promise<{ orders: number; sockets: number }> {
    return this.page.evaluate(() => fetch('/api/__mock/state').then((r) => r.json()))
  }
}

/** Abre a aplicação reiniciando o banco simulado no cenário informado. */
export async function openApp(page: Page, path = '/', scenario: Scenario = 'default') {
  const sep = path.includes('?') ? '&' : '?'
  await page.goto(`${path}${sep}scenario=${scenario}`)
  await expect(page.getByTestId('realtime-state')).toHaveAttribute('data-state', 'connected')
}

/** Login pela API (rápido) — o fluxo pela interface é coberto em auth.spec. */
export async function loginAs(page: Page, user: keyof typeof USERS) {
  const { email, password } = USERS[user]
  await page.evaluate(
    async ([e, p]) => {
      const res = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: e, password: p }) })
      const data = await res.json()
      localStorage.setItem('kurio:token', data.token)
    },
    [email, password],
  )
  await page.reload()
  await expect(page.getByTestId('realtime-state')).toHaveAttribute('data-state', 'connected')
  await expect(page.getByTestId('realtime-state')).toHaveAttribute('data-session', 'authenticated')
}

export async function loginViaUi(page: Page, user: keyof typeof USERS) {
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('E-mail', { exact: true }).fill(USERS[user].email)
  await dialog.getByLabel('Senha', { exact: true }).fill(USERS[user].password)
  await dialog.getByRole('button', { name: 'Entrar', exact: true }).click()
}

export const isMobile = (page: Page) => (page.viewportSize()?.width ?? 1440) < 768

/** Adiciona um NFT ao carrinho pela página de detalhe (edição padrão). */
export async function addToCartFromDetail(page: Page, nftId: string, opts: { quantity?: number; goToCart?: boolean } = {}) {
  await page.goto(`/nft/${nftId}`)
  await expect(page.getByTestId('availability')).toBeVisible()
  const mobile = isMobile(page)
  for (let i = 1; i < (opts.quantity ?? 1); i++) await page.getByRole('button', { name: 'Aumentar quantidade' }).filter({ visible: true }).first().click()
  if (mobile) await page.getByRole('button', { name: 'Comprar NFT', exact: true }).click()
  else await page.getByRole('button', { name: 'Comprar', exact: true }).click()
  await page.waitForURL('**/cart')
  await expect(page.getByTestId('cart-row').first()).toBeVisible()
}

export const test = base.extend<{ mock: MockServer }>({
  mock: async ({ page }, use) => {
    await use(new MockServer(page))
  },
})

export { expect }
