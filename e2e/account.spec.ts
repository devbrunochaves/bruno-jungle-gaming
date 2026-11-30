import { test, expect, openApp, loginAs } from './fixtures'

// PNG 1×1 válido para o upload de avatar
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

/** 8. Edição de perfil, avatar, senha e carteiras, com erros de validação. */
test.describe('Perfil e carteiras', () => {
  test('perfil: validação local, conflito da API, avatar e persistência', async ({ page, mock }) => {
    await openApp(page)
    await mock.fast()
    await loginAs(page, 'nova')
    await page.goto('/account/profile')
    const form = page.getByTestId('profile-form')

    await form.getByLabel('E-mail', { exact: true }).fill('invalido')
    await form.getByRole('button', { name: 'Salvar' }).click()
    await expect(form.getByText('Informe um e-mail válido.')).toBeVisible()

    // Conflito retornado pela API (username de outro usuário)
    await form.getByLabel('E-mail', { exact: true }).fill('nova@kurio.test')
    await form.getByLabel('Nome de usuário').fill('rafa')
    await form.getByRole('button', { name: 'Salvar' }).click()
    await expect(form.getByText('Este nome de usuário já está em uso.')).toBeVisible()

    await form.getByLabel('Nome de usuário').fill('nova.sato')
    await form.getByLabel('Nome de exibição').fill('Nova S.')
    await form.getByRole('button', { name: 'Salvar' }).click()
    await expect(page.getByText('Perfil atualizado.').first()).toBeVisible()

    // Avatar: tipo inválido e upload válido
    await page.getByLabel('Arquivo do avatar').setInputFiles({ name: 'a.gif', mimeType: 'image/gif', buffer: Buffer.from('GIF89a') })
    await expect(page.getByText('Envie uma imagem PNG, JPG ou WebP.')).toBeVisible()
    await page.getByLabel('Arquivo do avatar').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: PNG })
    await expect(page.getByTestId('avatar-image')).toBeVisible()

    await page.reload()
    await expect(form.getByLabel('Nome de exibição')).toHaveValue('Nova S.')
    await expect(form.getByLabel('Nome de usuário')).toHaveValue('nova.sato')
    await expect(page.getByTestId('avatar-image')).toBeVisible()
  })

  test('alteração de senha com senha atual incorreta e sucesso', async ({ page, mock }) => {
    await openApp(page)
    await mock.fast()
    await loginAs(page, 'nova')
    await page.goto('/account/profile')
    const form = page.getByTestId('profile-form')
    await form.getByLabel('Senha atual').fill('errada000')
    await form.getByLabel('Nova senha', { exact: true }).fill('curta')
    await form.getByRole('button', { name: 'Salvar' }).click()
    await expect(form.getByText('A senha deve ter pelo menos 8 caracteres.')).toBeVisible()
    await form.getByLabel('Nova senha', { exact: true }).fill('NovaSenha2026')
    await form.getByLabel('Confirmar nova senha').fill('NovaSenha2026')
    await form.getByRole('button', { name: 'Salvar' }).click()
    await expect(form.getByText('Senha atual incorreta.')).toBeVisible()
    await form.getByLabel('Senha atual').fill('Kurio@2026')
    await form.getByRole('button', { name: 'Salvar' }).click()
    await expect(page.getByText('Perfil e senha atualizados.').first()).toBeVisible()
  })

  test('carteiras: validação, cadastro da secundária e persistência', async ({ page, mock }) => {
    await openApp(page)
    await mock.fast()
    await loginAs(page, 'rafa') // sem carteiras no seed
    await page.goto('/account/wallets')
    const primary = page.getByTestId('wallet-primary')
    await primary.getByRole('button', { name: 'Salvar carteira' }).click()
    await expect(primary.getByText('Nome de exibição é obrigatório.')).toBeVisible()
    await expect(primary.getByText('Selecione uma rede.')).toBeVisible()

    await primary.getByLabel('Nome de exibição').fill('Rafa')
    await primary.getByLabel('Apelido da carteira').fill('Principal')
    await primary.getByLabel('Rede').selectOption('polygon')
    await primary.getByLabel('Nome do perfil').fill('rafa.kurio')
    await primary.getByLabel('Endereço da carteira').fill('0x123')
    await primary.getByLabel('Tipo de carteira').selectOption('metamask')
    await primary.getByLabel('Código de indicação').fill('KURIO-RAFA')
    await primary.getByLabel('E-mail').fill('rafa@kurio.test')
    await primary.getByLabel('Nome ENS').fill('rafa')
    await primary.getByRole('button', { name: 'Salvar carteira' }).click()
    await expect(primary.getByText(/Endereço inválido/)).toBeVisible()
    await primary.getByLabel('Endereço da carteira').fill('0x1111111111111111111111111111111111111111')
    await primary.getByRole('button', { name: 'Salvar carteira' }).click()
    await expect(page.getByText('Carteira principal salva.').first()).toBeVisible()

    // Secundária "igual à principal" com o mesmo endereço → erro da API
    await page.getByLabel('Igual à carteira principal').check()
    await page.getByRole('button', { name: 'Adicionar' }).click()
    const secondary = page.getByTestId('wallet-secondary')
    await expect(secondary.getByLabel('Nome do perfil')).toHaveValue('rafa.kurio')
    await secondary.getByLabel('Apelido da carteira').fill('Reserva')
    await secondary.getByLabel('Endereço da carteira').fill('0x1111111111111111111111111111111111111111')
    await secondary.getByRole('button', { name: 'Salvar carteira' }).click()
    await expect(secondary.getByText('Este endereço já está cadastrado na outra carteira.')).toBeVisible()
    await secondary.getByLabel('Endereço da carteira').fill('0x2222222222222222222222222222222222222222')
    await secondary.getByRole('button', { name: 'Salvar carteira' }).click()
    await expect(page.getByText('Carteira secundária salva.').first()).toBeVisible()

    await page.reload()
    await expect(page.getByTestId('wallet-secondary').getByLabel('Apelido da carteira')).toHaveValue('Reserva')
    await expect(page.getByTestId('wallet-primary').getByLabel('Rede')).toHaveValue('polygon')
  })
})
