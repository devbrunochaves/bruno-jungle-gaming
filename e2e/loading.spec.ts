import { test, expect, openApp } from './fixtures'

/** 12. Skeletons durante carregamento lento, feedback de falha e recuperação após nova tentativa. */
test.describe('Carregamento e falhas', () => {
  test('skeletons com dimensões preservadas durante carregamento lento', async ({ page, mock }) => {
    await openApp(page, '/', 'slow')
    await mock.config({ latency: { min: 2500, max: 2500 } })
    await page.goto('/?page=2')
    const skeletons = page.getByTestId('nft-card-skeleton')
    await expect(skeletons).toHaveCount(9)
    const box = await skeletons.first().boundingBox()
    await expect(page.getByTestId('nft-card')).toHaveCount(9, { timeout: 10000 })
    const card = await page.getByTestId('nft-card').first().boundingBox()
    // Sem deslocamento de layout: skeleton e card ocupam a mesma área
    expect(Math.abs(box!.height - card!.height)).toBeLessThan(4)
    expect(Math.abs(box!.width - card!.width)).toBeLessThan(2)

    await page.goto('/nft/nft-003')
    await expect(page.getByTestId('detail-skeleton')).toBeVisible()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Neon Vessel #552', { timeout: 10000 })
  })

  test('skeleton respeita movimento reduzido', async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' })
    const page = await context.newPage()
    await openApp(page, '/', 'slow')
    await page.goto('/?page=3')
    const animation = await page.getByTestId('nft-card-skeleton').first().locator('div').first().evaluate((el) => getComputedStyle(el).animationName)
    expect(animation).toBe('none')
    await context.close()
  })

  test('erro 5xx exibe feedback e recupera na nova tentativa', async ({ page }) => {
    await openApp(page, '/', 'server-error')
    // 2 falhas 503: a 1ª carga e a retentativa automática falham → estado de erro
    await expect(page.getByText('Não foi possível carregar o catálogo')).toBeVisible({ timeout: 15000 })
    await expect(page.getByRole('alert').filter({ hasText: 'Serviço temporariamente indisponível.' })).toBeVisible()
    await page.getByRole('button', { name: 'Tentar novamente' }).click()
    await expect(page.getByTestId('nft-card')).toHaveCount(9)
  })

  test('sem conexão exibe erro de rede e recupera', async ({ page }) => {
    await openApp(page, '/', 'offline')
    await expect(page.getByText('Sem conexão com o servidor')).toBeVisible({ timeout: 15000 })
    await page.getByRole('button', { name: 'Tentar novamente' }).click()
    await expect(page.getByTestId('nft-card')).toHaveCount(9)
  })
})
