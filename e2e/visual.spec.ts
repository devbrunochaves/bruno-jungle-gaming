import { test, expect, openApp, loginAs, addToCartFromDetail } from './fixtures'

/**
 * Regressão visual de Início, Detalhe, Carrinho e Pagamento (desktop e mobile).
 * Dados estáveis: cenário padrão, latência zero, relógio congelado, sem animações,
 * painel de mocks e toasts ocultos.
 */
test.describe('Regressão visual', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-28T12:00:00-03:00'))
  })

  const hideDynamic = async (page: import('@playwright/test').Page) => {
    await page.addStyleTag({ content: '[data-sonner-toaster], [data-testid="mock-panel-trigger"] { visibility: hidden !important; }' })
    await page.evaluate(() => document.fonts.ready)
    // Imagens com loading="lazy" fora da viewport: força o carregamento antes do fullPage
    await page.evaluate(async () => {
      const imgs = [...document.images]
      for (const img of imgs) img.loading = 'eager'
      await Promise.all(imgs.map((img) => img.decode().catch(() => undefined)))
    })
    await page.waitForTimeout(800)
  }

  test('início', async ({ page, mock }) => {
    await openApp(page)
    await mock.fast()
    await page.reload()
    await expect(page.getByTestId('nft-card')).toHaveCount(9)
    await hideDynamic(page)
    await expect(page).toHaveScreenshot('inicio.png', { fullPage: true })
  })

  test('detalhe', async ({ page, mock }) => {
    await openApp(page, '/nft/nft-001')
    await mock.fast()
    await expect(page.getByTestId('availability')).toBeVisible()
    await hideDynamic(page)
    await expect(page).toHaveScreenshot('detalhe.png', { fullPage: true })
  })

  test('carrinho', async ({ page, mock }) => {
    await openApp(page)
    await mock.fast()
    await addToCartFromDetail(page, 'nft-001')
    await addToCartFromDetail(page, 'nft-005')
    await expect(page.getByTestId('summary-total')).toBeVisible()
    await hideDynamic(page)
    await expect(page).toHaveScreenshot('carrinho.png', { fullPage: true })
  })

  test('pagamento', async ({ page, mock }) => {
    await openApp(page)
    await mock.fast()
    await loginAs(page, 'nova')
    await addToCartFromDetail(page, 'nft-001')
    await page.goto('/checkout')
    await expect(page.getByTestId('summary-total')).toBeVisible()
    await hideDynamic(page)
    await expect(page).toHaveScreenshot('pagamento.png', { fullPage: true })
  })
})
