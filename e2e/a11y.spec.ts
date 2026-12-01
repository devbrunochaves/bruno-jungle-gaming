import AxeBuilder from '@axe-core/playwright'
import { test, expect, openApp, loginAs, addToCartFromDetail } from './fixtures'

/** 11. Navegação por teclado, foco de diálogos e validação de formulários. */
test.describe('Acessibilidade', () => {
  test('navegação por teclado com foco visível e "pular para o conteúdo"', async ({ page, mock }) => {
    await openApp(page)
    await mock.fast()
    await page.keyboard.press('Tab')
    const skip = page.getByRole('link', { name: 'Pular para o conteúdo' })
    await expect(skip).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.locator('#conteudo')).toBeFocused()

    // Chega aos filtros e ativa uma coleção apenas pelo teclado
    const arte = page.getByTestId('filters').getByRole('button', { name: /Arte digital/ })
    await arte.focus()
    await expect(arte).toBeFocused()
    const outline = await arte.evaluate((el) => getComputedStyle(el).outlineStyle)
    expect(outline).not.toBe('none')
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/category=/)
    await expect(arte).toHaveAttribute('aria-pressed', 'true')
  })

  test('diálogo de login prende o foco, fecha com Esc e valida campos', async ({ page, mock }) => {
    await openApp(page)
    await mock.fast()
    await page.getByRole('link', { name: 'Entrar' }).first().click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByLabel('E-mail', { exact: true })).toBeFocused()

    // Tab percorre apenas elementos do diálogo
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab')
      expect(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))).toBe(true)
    }

    // Validação associada aos campos
    await dialog.getByRole('button', { name: 'Entrar', exact: true }).click()
    const email = dialog.getByLabel('E-mail', { exact: true })
    await expect(email).toHaveAttribute('aria-invalid', 'true')
    const describedBy = await email.getAttribute('aria-describedby')
    await expect(page.locator(`#${describedBy!.split(' ').pop()!.replace(/:/g, '\\:')}`)).toHaveText('Informe seu e-mail.')

    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(page).toHaveURL('/')
  })

  test('feedback acessível para mutations', async ({ page, mock }) => {
    await openApp(page)
    await mock.fast()
    await addToCartFromDetail(page, 'nft-001')
    await expect(page.getByTestId('live-region')).toHaveText('Item adicionado ao carrinho.')
  })

  test('sem violações críticas de acessibilidade (axe) nas telas principais', async ({ page, mock }) => {
    test.setTimeout(240_000) // percorre todas as telas principais com axe; folga para máquinas lentas e CI
    await openApp(page)
    await mock.fast()
    await loginAs(page, 'nova')
    await addToCartFromDetail(page, 'nft-001')
    for (const path of ['/', '/nft/nft-001', '/cart', '/checkout', '/account/profile', '/account/wallets']) {
      await page.goto(path)
      await page.getByRole('main').waitFor()
      await page.waitForTimeout(1200)
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).exclude('[data-sonner-toaster]').analyze()
      const serious = results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')
      expect(serious.map((v) => `${path}: ${v.id} — ${v.nodes.length} nó(s)`)).toEqual([])
    }
  })
})
