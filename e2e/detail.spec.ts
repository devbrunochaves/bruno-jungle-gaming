import { test, expect, openApp, addToCartFromDetail } from './fixtures'

/** 2. Acesso direto ao detalhe e tratamento de recurso inexistente. */
test.describe('Detalhe do NFT', () => {
  test('acesso direto exibe dados e edições', async ({ page, mock }) => {
    await openApp(page, '/nft/nft-001')
    await mock.fast()
    await expect(page.getByRole('heading', { level: 1, name: 'Emerald Ape #042' })).toBeVisible()
    await expect(page.getByRole('radio', { name: '1/50' })).toBeChecked()
    await expect(page.getByTestId('availability')).toContainText('até 10 por pedido')
  })

  test('NFT inexistente e rota inexistente mostram 404', async ({ page }) => {
    await openApp(page, '/nft/nao-existe')
    await expect(page.getByRole('heading', { name: 'NFT não encontrado' })).toBeVisible()
    await page.goto('/rota/que/nao/existe')
    await expect(page.getByRole('heading', { name: 'Página não encontrada' })).toBeVisible()
  })

  test('edição indisponível e limite de quantidade', async ({ page, mock }) => {
    await openApp(page, '/nft/nft-002')
    await mock.fast()
    // nft-002: edição 1/1 esgotada no seed
    await expect(page.getByRole('radio', { name: '1/1 (esgotada)' })).toBeDisabled()
    // Edição 1/10: limite de 3 por pedido
    await page.getByText('1/10', { exact: true }).click()
    const plus = page.getByRole('button', { name: 'Aumentar quantidade' }).filter({ visible: true }).first()
    for (let i = 0; i < 5; i++) if (await plus.isEnabled()) await plus.click()
    await expect(page.getByTestId('detail-qty').filter({ visible: true }).first()).toHaveText('3')
    await expect(plus).toBeDisabled()
  })

  test('NFT totalmente esgotado não permite compra', async ({ page }) => {
    await openApp(page, '/nft/nft-012')
    await expect(page.getByText('Todas as edições deste NFT estão esgotadas.')).toBeVisible()
  })

  test('quantidade já no carrinho reduz o limite', async ({ page, mock }) => {
    await openApp(page)
    await mock.fast()
    await addToCartFromDetail(page, 'nft-002')
    await page.goto('/nft/nft-002')
    await expect(page.getByTestId('availability')).toContainText('1 no carrinho')
  })
})
