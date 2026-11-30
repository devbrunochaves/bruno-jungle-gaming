import { test, expect, openApp, loginAs, loginViaUi, addToCartFromDetail, isMobile } from './fixtures'

/** 5. Carrinho, quantidades, remoção, cupom e persistência após refresh/login. */
test.describe('Carrinho', () => {
  test('quantidades, remoção, cupom e totais coerentes', async ({ page, mock }) => {
    await openApp(page)
    await mock.fast()
    await addToCartFromDetail(page, 'nft-001')
    await addToCartFromDetail(page, 'nft-007')
    await expect(page.getByTestId('cart-row')).toHaveCount(2)
    await expect(page.getByTestId('summary-subtotal')).toHaveText('2.18 ETH')
    await expect(page.getByTestId('summary-total')).toHaveText('2.196 ETH')

    const row = page.getByTestId('cart-row').filter({ hasText: 'Emerald Ape #042' })
    await row.getByRole('button', { name: 'Aumentar quantidade' }).filter({ visible: true }).click()
    await expect(row.getByTestId('row-qty').filter({ visible: true })).toHaveText('2')
    await expect(page.getByTestId('summary-subtotal')).toHaveText('3.37 ETH')

    // Cupom inválido / expirado / válido
    const coupon = page.getByPlaceholder('Digite o código promocional...')
    await coupon.fill('NAOEXISTE')
    await page.getByRole('button', { name: 'Aplicar' }).click()
    await expect(page.getByText('Código promocional inválido.')).toBeVisible()
    await coupon.fill('BLACKFRIDAY')
    await page.getByRole('button', { name: 'Aplicar' }).click()
    await expect(page.getByText('Este código promocional expirou.')).toBeVisible()
    await coupon.fill('KURIO10')
    await page.getByRole('button', { name: 'Aplicar' }).click()
    await expect(page.getByTestId('applied-coupon')).toHaveText('KURIO10')
    await expect(page.getByTestId('summary-discount')).toHaveText('(-) 0.337 ETH')
    await expect(page.getByTestId('summary-total')).toHaveText('3.049 ETH')
    await page.getByRole('button', { name: 'Remover', exact: true }).click()
    await expect(page.getByTestId('summary-total')).toHaveText('3.386 ETH')

    // Remoção
    await page.getByRole('button', { name: 'Remover Golden Beat #207 do carrinho' }).filter({ visible: true }).click()
    await expect(page.getByTestId('cart-row')).toHaveCount(1)

    // Persistência após refresh
    await page.reload()
    await expect(page.getByTestId('cart-row')).toHaveCount(1)
    await expect(page.getByTestId('summary-subtotal')).toHaveText('2.38 ETH')
  })

  test('itens do visitante são preservados ao autenticar', async ({ page, mock }) => {
    await openApp(page)
    await mock.fast()
    await loginAs(page, 'nova')
    await addToCartFromDetail(page, 'nft-004') // item já salvo no carrinho do usuário
    // logout → visitante adiciona outro item
    await page.evaluate(() => localStorage.removeItem('kurio:token'))
    await page.goto('/')
    await addToCartFromDetail(page, 'nft-005')
    await expect(page.getByTestId('cart-row')).toHaveCount(1)
    await page.getByRole('button', { name: 'Conectar e finalizar' }).click()
    await loginViaUi(page, 'nova')
    await expect(page).toHaveURL(/\/checkout$/)
    await page.goto('/cart')
    await expect(page.getByTestId('cart-row')).toHaveCount(2)
    if (!isMobile(page)) await expect(page.getByTestId('cart-count')).toHaveText('2')
  })
})
