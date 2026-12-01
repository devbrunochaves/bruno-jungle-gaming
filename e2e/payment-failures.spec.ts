import { test, expect, openApp, loginAs, addToCartFromDetail } from './fixtures'

async function prepareCheckout(page: import('@playwright/test').Page) {
  await loginAs(page, 'nova')
  await addToCartFromDetail(page, 'nft-001')
  await page.goto('/checkout')
  await page.getByRole('button', { name: 'Confirmar compra' }).click()
  await expect(page.getByTestId('review')).toBeVisible()
}

/** 7. Falha de pagamento, clique repetido e timeout com recuperação do mesmo pedido. */
test.describe('Falhas no pagamento', () => {
  test('pagamento recusado preserva o carrinho e permite nova tentativa', async ({ page, mock }) => {
    await openApp(page, '/', 'payment-declined')
    await mock.config({ latency: { min: 0, max: 0 }, paymentDelayMs: 800 })
    await prepareCheckout(page)
    await page.getByTestId('confirm-purchase').click()
    await expect(page.getByTestId('order-declined')).toBeVisible({ timeout: 15000 })
    await expect(page.getByTestId('order-declined')).toContainText('Nenhum valor foi cobrado')
    await page.goto('/cart')
    await expect(page.getByTestId('cart-row')).toHaveCount(1)
  })

  test('cliques repetidos criam um único pedido', async ({ page, mock }) => {
    await openApp(page)
    await mock.config({ latency: { min: 400, max: 400 }, paymentDelayMs: 800 })
    await prepareCheckout(page)
    const confirm = page.getByTestId('confirm-purchase')
    await confirm.click({ clickCount: 3, delay: 20 })
    await expect(page.getByTestId('receipt')).toBeVisible({ timeout: 15000 })
    expect((await mock.state()).orders).toBe(1)
  })

  test('timeout após criação recupera o mesmo pedido por idempotência', async ({ page, mock }) => {
    await openApp(page, '/', 'order-timeout')
    await mock.config({ latency: { min: 0, max: 0 }, paymentDelayMs: 1500 })
    await prepareCheckout(page)
    await page.getByTestId('confirm-purchase').click()
    // 1ª resposta excede o timeout do cliente (6 s); a retentativa usa a mesma chave
    await expect(page.getByTestId('receipt')).toBeVisible({ timeout: 30000 })
    expect((await mock.state()).orders).toBe(1)
  })

  test('refresh com pedido pendente retoma sem criar outra compra', async ({ page, mock }) => {
    await openApp(page)
    // 8 s de pagamento: folga para o reload terminar antes da confirmação mesmo em máquina lenta
    await mock.config({ latency: { min: 0, max: 0 }, paymentDelayMs: 8000 })
    await prepareCheckout(page)
    await page.getByTestId('confirm-purchase').click()
    await expect(page.getByTestId('order-pending')).toBeVisible()
    await page.reload()
    await expect(page.getByTestId('order-pending')).toBeVisible()
    await expect(page.getByTestId('receipt')).toBeVisible({ timeout: 20000 })
    expect((await mock.state()).orders).toBe(1)
  })

  test('carteira recusa a conexão', async ({ page, mock }) => {
    await openApp(page, '/', 'wallet-rejected')
    await mock.fast()
    await loginAs(page, 'nova')
    await addToCartFromDetail(page, 'nft-001')
    await page.goto('/checkout')
    await page.getByRole('button', { name: 'Confirmar compra' }).click()
    await expect(page.getByRole('alert').filter({ hasText: 'A conexão foi recusada na carteira' })).toBeVisible()
    await expect(page.getByTestId('review')).toBeHidden()
  })
})
