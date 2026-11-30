import { test, expect, openApp, loginViaUi, isMobile } from './fixtures'

/** 6. Compra completa, do catálogo ao recibo confirmado. */
test('compra completa do catálogo ao recibo confirmado', async ({ page, mock }) => {
  await openApp(page)
  await mock.fast()
  await mock.config({ paymentDelayMs: 1200 })

  // Catálogo → detalhe
  await page.getByRole('link', { name: 'Violet Nomad #314' }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: 'Violet Nomad #314' })).toBeVisible()
  await page.getByRole('button', { name: 'Aumentar quantidade' }).filter({ visible: true }).first().click()
  await page.getByRole('button', { name: isMobile(page) ? 'Comprar NFT' : 'Comprar', exact: true }).click()

  // Carrinho → login → pagamento
  await expect(page).toHaveURL(/\/cart$/)
  await expect(page.getByTestId('summary-total')).toHaveText('2.796 ETH')
  await page.getByRole('button', { name: 'Conectar e finalizar' }).click()
  await loginViaUi(page, 'nova')
  await expect(page).toHaveURL(/\/checkout$/)

  // Validação dos campos do layout
  await page.getByLabel('Código de indicação').fill('')
  await page.getByRole('button', { name: 'Confirmar compra' }).click()
  await expect(page.getByText('Código de indicação é obrigatório.')).toBeVisible()
  await page.getByLabel('Código de indicação').fill('KURIO-NOVA')

  // Seleção de carteira e rede (WalletConnect)
  await page.getByRole('radio', { name: 'WalletConnect' }).check()
  await page.getByRole('button', { name: 'Confirmar compra' }).click()

  // Revisão antes do envio
  const review = page.getByTestId('review')
  await expect(review).toBeVisible()
  await expect(review).toContainText('WalletConnect')
  await expect(review).toContainText('2.796 ETH')
  await review.getByTestId('confirm-purchase').click()

  // Pendente → confirmado pela simulação
  await expect(page.getByTestId('order-pending')).toBeVisible()
  const receipt = page.getByTestId('receipt')
  await expect(receipt).toBeVisible({ timeout: 15000 })
  await expect(receipt).toContainText('Seus NFTs agora estão na sua carteira')
  await expect(receipt.getByTestId('receipt-line')).toHaveCount(1)
  await expect(receipt).toContainText('(x 2)')
  await expect(receipt.getByTestId('receipt-total')).toHaveText('2.796 ETH')
  await expect(receipt).toContainText('WalletConnect')

  // O recibo é um snapshot: mudar o preço no catálogo não altera o pedido
  await mock.updateNft('nft-005', 'nft-005-limited-50', { price: '9.99' })
  await page.reload()
  await expect(page.getByTestId('receipt-total')).toHaveText('2.796 ETH')

  // Itens comprados saem do carrinho
  await page.goto('/cart')
  await expect(page.getByTestId('cart-empty')).toBeVisible()
})
