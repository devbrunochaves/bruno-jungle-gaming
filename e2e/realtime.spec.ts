import { test, expect, openApp, loginAs, addToCartFromDetail } from './fixtures'

/** 9. Alteração de preço/disponibilidade via Socket.IO durante o checkout. */
test.describe('Tempo real no checkout', () => {
  test('preço muda durante o checkout: a UI informa, atualiza o resumo e exige nova confirmação', async ({ page, mock }) => {
    await openApp(page)
    await mock.fast()
    await loginAs(page, 'nova')
    await addToCartFromDetail(page, 'nft-001')
    await page.goto('/checkout')
    await expect(page.getByTestId('summary-total')).toHaveText('1.206 ETH')
    await page.getByRole('button', { name: 'Confirmar compra' }).click()
    const review = page.getByTestId('review')
    await expect(review).toBeVisible()

    // Servidor altera o preço → evento nft.updated pelo socket.io-client
    await mock.bumpCartItemPrice()
    // Aviso visível + anúncio acessível (aria-live) da alteração
    await expect(page.getByTestId('change-notice')).toContainText('O preço de Emerald Ape #042 mudou')
    await expect(review.getByTestId('quote-changed')).toContainText('1.356 ETH')
    await expect(review.getByTestId('confirm-purchase')).toBeDisabled()

    await review.getByRole('button', { name: 'Revisar com os novos valores' }).click()
    await expect(review.getByTestId('confirm-purchase')).toBeEnabled()
    await review.getByTestId('confirm-purchase').click()
    await expect(page.getByTestId('receipt-total')).toHaveText('1.356 ETH', { timeout: 15000 })
  })

  test('cenário "price-change": alteração emitida pelo servidor ao abrir o pagamento', async ({ page, mock }) => {
    await openApp(page, '/', 'price-change')
    await mock.fast()
    await loginAs(page, 'nova')
    await addToCartFromDetail(page, 'nft-001')
    await page.goto('/checkout')
    await expect(page.getByTestId('change-notice')).toContainText('Emerald Ape #042')
    await expect(page.getByTestId('summary-total')).toHaveText('1.356 ETH')
  })

  test('edição esgota durante o checkout e a compra é bloqueada', async ({ page, mock }) => {
    await openApp(page, '/', 'sold-out')
    await mock.fast()
    await loginAs(page, 'nova')
    await addToCartFromDetail(page, 'nft-001')
    await page.goto('/checkout')
    await expect(page.getByTestId('change-notice')).toBeVisible()
    await expect(page.getByText(/esgotou/).first()).toBeVisible()
    await page.getByRole('button', { name: 'Confirmar compra' }).click()
    await expect(page.getByRole('alert').filter({ hasText: 'Ajuste o carrinho' })).toBeVisible()
  })

  test('carrinho aberto reflete a alteração de disponibilidade', async ({ page, mock }) => {
    await openApp(page)
    await mock.fast()
    await addToCartFromDetail(page, 'nft-001', { quantity: 3 })
    await mock.updateNft('nft-001', 'nft-001-limited-50', { available: 2 })
    await expect(page.getByTestId('change-notice')).toContainText('A disponibilidade de Emerald Ape #042 mudou')
    await expect(page.getByText('restam apenas 2 unidade(s)')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Conectar e finalizar' })).toBeDisabled()
  })
})

/** 10. Eventos duplicados ou antigos, desconexão e retomada de pedido pendente. */
test.describe('Resiliência do tempo real', () => {
  test('evento duplicado ou antigo não regride o estado', async ({ page, mock }) => {
    await openApp(page, '/nft/nft-001')
    await mock.fast()
    const price = page.getByTestId('detail-price')
    await expect(price).toContainText('1.19 ETH')

    await mock.updateNft('nft-001', 'nft-001-limited-50', { price: '1.50' })
    await expect(price).toContainText('1.50 ETH')
    await mock.updateNft('nft-001', 'nft-001-limited-50', { price: '1.75' })
    await expect(price).toContainText('1.75 ETH')
    const state = page.getByTestId('realtime-state')

    await mock.replayLastEvent('nft.updated')
    await expect(state).toHaveAttribute('data-last-result', 'duplicate')
    await expect(price).toContainText('1.75 ETH')

    await mock.sendStaleEvent('nft.updated')
    await expect(state).toHaveAttribute('data-last-result', 'stale')
    await expect(price).toContainText('1.75 ETH')
  })

  test('queda da conexão com pedido pendente: reconecta, reconcilia e não duplica a compra', async ({ page, mock }) => {
    await openApp(page)
    await mock.config({ latency: { min: 0, max: 0 }, paymentDelayMs: 2500 })
    await loginAs(page, 'nova')
    await addToCartFromDetail(page, 'nft-001')
    await page.goto('/checkout')
    await page.getByRole('button', { name: 'Confirmar compra' }).click()
    await page.getByTestId('confirm-purchase').click()
    await expect(page.getByTestId('order-pending')).toBeVisible()

    // Servidor fora do ar por 4 s: o evento order.updated é perdido
    await mock.dropSocket(4000)
    await expect(page.getByTestId('realtime-state')).toHaveAttribute('data-state', 'disconnected')
    await expect(page.getByText('Conexão em tempo real interrompida')).toBeVisible()

    // Após reconectar, o REST é consultado e o pedido confirmado é recuperado
    await expect(page.getByTestId('realtime-state')).toHaveAttribute('data-state', 'connected', { timeout: 15000 })
    await expect(page.getByTestId('receipt')).toBeVisible({ timeout: 15000 })
    expect((await mock.state()).orders).toBe(1)
  })

  test('eventos de outra sessão não alcançam o novo usuário', async ({ page, mock }) => {
    await openApp(page)
    await mock.config({ latency: { min: 0, max: 0 }, paymentDelayMs: 1500 })
    await loginAs(page, 'nova')
    await addToCartFromDetail(page, 'nft-001')
    await page.goto('/checkout')
    await page.getByRole('button', { name: 'Confirmar compra' }).click()
    await page.getByTestId('confirm-purchase').click()
    await expect(page.getByTestId('order-pending')).toBeVisible()
    // Troca para Rafa antes do pedido de Nova ser resolvido
    await page.evaluate(() => localStorage.removeItem('kurio:pending-checkout'))
    await loginAs(page, 'rafa')
    await page.goto('/')
    await page.waitForTimeout(2500)
    // O evento order.updated de Nova não é aplicado na sessão de Rafa
    await expect(page.getByTestId('realtime-state')).not.toHaveAttribute('data-last-result', 'applied')
  })
})
