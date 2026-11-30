import { test, expect, openApp, isMobile } from './fixtures'

/** 1. Busca, filtros combinados, ordenação, paginação e restauração pelo histórico. */
test.describe('Catálogo', () => {
  test('busca, filtros, ordenação e paginação compõem a URL e sobrevivem a refresh e histórico', async ({ page, mock }) => {
    await openApp(page)
    await mock.fast()
    const cards = page.getByTestId('nft-card')
    await expect(cards).toHaveCount(9)
    await expect(page.getByTestId('results-status')).toContainText('36 NFTs encontrados')

    // Paginação
    await page.getByRole('link', { name: 'Página 2' }).click()
    await expect(page).toHaveURL(/page=2/)
    await expect(page.getByTestId('results-status')).toContainText('Página 2 de 4')

    // Ordenação reinicia a paginação
    await page.getByLabel('Ordenar por:').selectOption('price-asc')
    await expect(page).toHaveURL(/sort=price-asc/)
    await expect(page).not.toHaveURL(/page=2/)
    const prices = await cards.locator('p span.font-bold').allInnerTexts()
    const values = prices.map((p) => Number(p.replace(/[^\d.]/g, '')))
    expect(values).toEqual([...values].sort((a, b) => a - b))

    if (!isMobile(page)) {
      // Filtros combinados (coleção + rede) — mudança de filtro reinicia a paginação
      await page.getByRole('link', { name: 'Página 2' }).click()
      await page.getByTestId('filters').getByRole('button', { name: /Arte digital/ }).click()
      await expect(page).toHaveURL(/category=/)
      await expect(page).not.toHaveURL(/page=2/)
      await page.getByTestId('filters').getByRole('button', { name: /Polygon/ }).click()
      await expect(page).toHaveURL(/network=/)
      await expect(page.getByTestId('empty-state').or(page.getByTestId('nft-grid'))).toBeVisible()
      const status = page.getByTestId('results-status')
      await expect(status).toContainText(/NFTs encontrados/)
      // Somente Arte digital em Ethereum existe no seed → combinação vazia
      await expect(page.getByTestId('empty-state')).toBeVisible()

      // Histórico: volta para "Arte digital" sem rede
      await page.goBack()
      await expect(page).not.toHaveURL(/network=/)
      await expect(page.getByTestId('results-status')).toContainText('12 NFTs encontrados')
      await page.goForward()
      await expect(page.getByTestId('empty-state')).toBeVisible()
      await page.goBack()
    }

    // Busca
    await page.goto('/?q=nomad')
    await expect(page.getByText('Resultados para')).toBeVisible()
    await expect(cards.first()).toContainText(/Nomad/i)
    const searchUrl = page.url()

    // Refresh mantém o estado
    await page.reload()
    await expect(page).toHaveURL(searchUrl)
    await expect(page.getByText('Resultados para')).toBeVisible()
    await expect(cards.first()).toContainText(/Nomad/i)
  })

  test('resultado vazio oferece limpar a busca', async ({ page, mock }) => {
    await openApp(page, '/?q=nada-existe-aqui')
    await mock.fast()
    await expect(page.getByTestId('empty-state')).toBeVisible()
    await page.getByRole('button', { name: 'Limpar busca e filtros' }).click()
    await expect(page.getByTestId('nft-card')).toHaveCount(9)
  })

  test('cenário de catálogo vazio', async ({ page }) => {
    await openApp(page, '/', 'empty')
    await expect(page.getByTestId('empty-state')).toBeVisible()
  })

  test('respostas fora de ordem não sobrescrevem a consulta atual', async ({ page, mock }) => {
    await openApp(page, '/', 'flaky')
    await mock.config({ latency: { min: 50, max: 1800 } })
    // Troca rápida de ordenação: só o último parâmetro pode prevalecer
    const sort = page.getByLabel('Ordenar por:')
    await sort.selectOption('price-desc')
    await sort.selectOption('name')
    await sort.selectOption('price-asc')
    await expect(page).toHaveURL(/sort=price-asc/)
    await expect(page.getByTestId('nft-grid')).toHaveCSS('opacity', '1', { timeout: 15000 })
    const prices = await page.getByTestId('nft-card').locator('p span.font-bold').allInnerTexts()
    const values = prices.map((p) => Number(p.replace(/[^\d.]/g, '')))
    expect(values).toEqual([...values].sort((a, b) => a - b))
  })
})
