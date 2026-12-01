import { test, expect, openApp, loginAs } from './fixtures'

/** 4. Favoritos, incluindo falha de mutation e recuperação do estado. */
test.describe('Favoritos', () => {
  test('persistem para o usuário autenticado', async ({ page, mock }) => {
    await openApp(page, '/nft/nft-001')
    await mock.fast()
    await loginAs(page, 'nova')
    const fav = page.getByRole('button', { name: 'Favoritar', exact: true })
    await expect(fav).not.toHaveAttribute('aria-busy', 'true')
    await fav.click()
    await expect(page.getByRole('button', { name: 'Favoritado' })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByTestId('live-region')).toHaveText('Emerald Ape #042 adicionado aos favoritos.')
    await page.reload()
    await expect(page.getByRole('button', { name: 'Favoritado' })).toBeVisible()
    await page.goto('/account/favorites')
    await expect(page.getByTestId('favorites-list')).toContainText('Emerald Ape #042')
  })

  test('visitante é levado ao login', async ({ page }) => {
    await openApp(page, '/nft/nft-001')
    await page.getByRole('button', { name: 'Favoritar', exact: true }).click()
    await expect(page).toHaveURL(/\/login\?redirect=/)
  })

  test('falha na mutation faz rollback otimista e permite nova tentativa', async ({ page, mock }) => {
    await openApp(page, '/nft/nft-001', 'favorites-failure')
    await loginAs(page, 'nova')
    const button = page.getByRole('button', { name: /Favorit/ }).filter({ visible: true }).first()
    // Espera a lista de favoritos do usuário carregar (o botão fica aria-busy até lá)
    await expect(button).not.toHaveAttribute('aria-busy', 'true')
    // Latência alta só na mutation: a janela otimista precisa durar o bastante para ser observada
    // mesmo em máquinas lentas (com 300 ms o rollback às vezes chegava antes da asserção).
    await mock.config({ latency: { min: 2000, max: 2000 } })
    await button.click()
    // Atualização otimista imediata…
    await expect(button).toHaveAttribute('aria-pressed', 'true')
    // …e rollback após o erro da API
    await expect(page.getByText(/O favorito de Emerald Ape #042 foi restaurado/).first()).toBeVisible()
    await expect(button).toHaveAttribute('aria-pressed', 'false')
    // A falha ocorre uma única vez: nova tentativa funciona
    await button.click()
    await expect(button).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByTestId('live-region')).toHaveText('Emerald Ape #042 adicionado aos favoritos.')
    await page.reload()
    await expect(page.getByRole('button', { name: 'Favoritado' })).toBeVisible()
  })
})
