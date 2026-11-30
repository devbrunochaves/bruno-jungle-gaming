import { test, expect, openApp, loginAs, loginViaUi, addToCartFromDetail, USERS } from './fixtures'

/** 3. Cadastro, login, expiração de sessão, logout e troca de usuário. */
test.describe('Conta e sessão', () => {
  test('cadastro valida campos, trata conflito e autentica', async ({ page, mock }) => {
    await openApp(page, '/register')
    await mock.fast()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: 'Criar conta' }).click()
    await expect(dialog.getByText('Informe seu e-mail.')).toBeVisible()
    await expect(dialog.getByLabel('E-mail', { exact: true })).toHaveAttribute('aria-invalid', 'true')

    // Conflito de e-mail vindo da API
    await dialog.getByLabel('Nome de usuário').fill('colecionador')
    await dialog.getByLabel('E-mail', { exact: true }).fill(USERS.nova.email)
    await dialog.getByLabel('Senha', { exact: true }).fill('Senha1234')
    await dialog.getByLabel('Confirmar senha').fill('Senha1234')
    await dialog.getByRole('button', { name: 'Criar conta' }).click()
    await expect(dialog.getByText('Este e-mail já está em uso.')).toBeVisible()

    // Sucesso
    await dialog.getByLabel('E-mail', { exact: true }).fill('novo@kurio.test')
    await dialog.getByRole('button', { name: 'Criar conta' }).click()
    await expect(page.getByRole('link', { name: /Minha conta/ })).toBeVisible()
  })

  test('login com retorno ao fluxo anterior e sessão recuperada após refresh', async ({ page, mock }) => {
    await openApp(page, '/account/wallets')
    await mock.fast()
    await expect(page).toHaveURL(/\/login\?redirect=/)
    // Credenciais inválidas
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('E-mail', { exact: true }).fill(USERS.nova.email)
    await dialog.getByLabel('Senha', { exact: true }).fill('errada123')
    await dialog.getByRole('button', { name: 'Entrar', exact: true }).click()
    await expect(dialog.getByRole('alert')).toContainText('E-mail ou senha incorretos.')
    await loginViaUi(page, 'nova')
    await expect(page).toHaveURL(/\/account\/wallets$/)
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Carteira principal' })).toBeVisible()
  })

  test('expiração durante a navegação preserva o contexto para retomada', async ({ page, mock }) => {
    await openApp(page)
    await mock.fast()
    await loginAs(page, 'nova')
    await addToCartFromDetail(page, 'nft-003')
    await page.goto('/checkout')
    await expect(page.getByRole('heading', { name: 'Perfil do colecionador' })).toBeVisible()
    await page.getByLabel('Nome de exibição').fill('Nova em retomada')

    await mock.expireSessions()
    await page.getByRole('button', { name: 'Confirmar compra' }).click()
    await expect(page).toHaveURL(/\/login\?redirect=%2Fcheckout&reason=expired/)
    await expect(page.getByText('continuar de onde parou')).toBeVisible()

    await loginViaUi(page, 'nova')
    await expect(page).toHaveURL(/\/checkout$/)
    // Rascunho e carrinho preservados
    await expect(page.getByLabel('Nome de exibição')).toHaveValue('Nova em retomada')
    await expect(page.getByText('Neon Vessel #552')).toBeVisible()
  })

  test('logout e troca de usuário limpam dados privados', async ({ page, mock }) => {
    await openApp(page)
    await mock.fast()
    await loginAs(page, 'nova')
    await page.goto('/account/favorites')
    await expect(page.getByTestId('favorites-list').getByTestId('nft-card')).toHaveCount(2)

    await page.getByRole('button', { name: 'Sair' }).click()
    await expect(page).toHaveURL('/')
    await page.goto('/account/favorites')
    await expect(page).toHaveURL(/\/login/)

    await loginViaUi(page, 'rafa')
    await expect(page).toHaveURL(/\/account\/favorites$/)
    await expect(page.getByTestId('favorites-empty')).toBeVisible()
    await page.goto('/account/profile')
    await expect(page.getByLabel('E-mail', { exact: true })).toHaveValue(USERS.rafa.email)
  })
})
