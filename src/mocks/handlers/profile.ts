import { HttpResponse } from 'msw'
import type { ChangePasswordRequest, UpdateAvatarRequest, UpdateProfileRequest, User } from '@/contracts'
import { db, hashPassword, persist, toPublicUser } from '../db'
import { apiError, readJson, requireUser, validationError } from '../http'
import { passwordIssues } from './auth'
import { route } from './route'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const USERNAME_RE = /^[a-z0-9_.]{3,20}$/
const ENS_RE = /^[a-z0-9-]{3,32}(\.[a-z0-9-]{2,32})?$/

export const profileHandlers = [
  route('get', '/me', ({ request }) => HttpResponse.json<User>(toPublicUser(requireUser(request)))),

  route('patch', '/me', async ({ request }) => {
    const user = requireUser(request)
    const body = await readJson<UpdateProfileRequest>(request)
    const displayName = (body.displayName ?? '').trim()
    const username = (body.username ?? '').trim().toLowerCase()
    const email = (body.email ?? '').trim().toLowerCase()
    const ensName = (body.ensName ?? '').trim().toLowerCase().replace(/\.eth$/, '') || null
    const walletNickname = (body.walletNickname ?? '').trim() || null
    const fieldErrors: Record<string, string> = {}
    if (displayName.length < 2 || displayName.length > 40) fieldErrors.displayName = 'Use entre 2 e 40 caracteres.'
    if (!USERNAME_RE.test(username)) fieldErrors.username = 'Use 3 a 20 caracteres: letras minúsculas, números, "_" ou ".".'
    if (!EMAIL_RE.test(email)) fieldErrors.email = 'Informe um e-mail válido.'
    if (ensName && !ENS_RE.test(ensName)) fieldErrors.ensName = 'Nome ENS inválido.'
    if (walletNickname && walletNickname.length > 30) fieldErrors.walletNickname = 'Máximo de 30 caracteres.'
    if (Object.keys(fieldErrors).length) return validationError(fieldErrors)
    const s = db()
    if (s.users.some((u) => u.id !== user.id && u.email === email)) return apiError(409, 'EMAIL_TAKEN', 'Este e-mail já está em uso.', { fieldErrors: { email: 'Este e-mail já está em uso.' } })
    if (s.users.some((u) => u.id !== user.id && u.username === username)) return apiError(409, 'USERNAME_TAKEN', 'Este nome de usuário já está em uso.', { fieldErrors: { username: 'Este nome de usuário já está em uso.' } })
    Object.assign(user, { displayName, username, email, ensName, walletNickname })
    persist()
    return HttpResponse.json<User>(toPublicUser(user))
  }),

  route('put', '/me/avatar', async ({ request }) => {
    const user = requireUser(request)
    const body = await readJson<UpdateAvatarRequest>(request)
    const dataUrl = body.dataUrl ?? null
    if (dataUrl !== null) {
      if (!/^data:image\/(png|jpeg|webp);base64,/.test(dataUrl)) return validationError({ avatar: 'Envie uma imagem PNG, JPG ou WebP.' })
      if (dataUrl.length > 1_400_000) return validationError({ avatar: 'A imagem deve ter no máximo 1 MB.' })
    }
    user.avatarUrl = dataUrl
    persist()
    return HttpResponse.json<User>(toPublicUser(user))
  }),

  route('post', '/me/password', async ({ request }) => {
    const user = requireUser(request)
    const body = await readJson<ChangePasswordRequest>(request)
    if (!body.currentPassword || (await hashPassword(body.currentPassword, user.salt)) !== user.passwordHash) {
      return validationError({ currentPassword: 'Senha atual incorreta.' })
    }
    const issue = passwordIssues(body.newPassword ?? '')
    if (issue) return validationError({ newPassword: issue })
    if (body.newPassword === body.currentPassword) return validationError({ newPassword: 'A nova senha deve ser diferente da atual.' })
    user.passwordHash = await hashPassword(body.newPassword!, user.salt)
    persist()
    return new HttpResponse(null, { status: 204 })
  }),
]
