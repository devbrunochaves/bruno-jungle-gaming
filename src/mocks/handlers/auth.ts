import { HttpResponse } from 'msw'
import type { AuthResponse, LoginRequest, RegisterRequest, Session } from '@/contracts'
import { uid } from '@/lib/ids'
import { db, hashPassword, persist, toPublicUser, type DbUser } from '../db'
import { apiError, bearer, readJson, requireUser, validationError } from '../http'
import { route } from './route'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const USERNAME_RE = /^[a-z0-9_.]{3,20}$/

export function passwordIssues(password: string): string | null {
  if (password.length < 8) return 'A senha deve ter pelo menos 8 caracteres.'
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return 'A senha deve conter letras e números.'
  return null
}

function createSession(user: DbUser): AuthResponse {
  const s = db()
  const token = uid('tok')
  const expiresAt = Date.now() + s.config.sessionTtlMs
  s.sessions.push({ token, userId: user.id, expiresAt })
  persist()
  return { token, session: { user: toPublicUser(user), expiresAt: new Date(expiresAt).toISOString() } }
}

export const authHandlers = [
  route('post', '/auth/register', async ({ request }) => {
    const body = await readJson<RegisterRequest>(request)
    const username = (body.username ?? '').trim().toLowerCase()
    const email = (body.email ?? '').trim().toLowerCase()
    const password = body.password ?? ''
    const fieldErrors: Record<string, string> = {}
    if (!USERNAME_RE.test(username)) fieldErrors.username = 'Use 3 a 20 caracteres: letras minúsculas, números, "_" ou ".".'
    if (!EMAIL_RE.test(email)) fieldErrors.email = 'Informe um e-mail válido.'
    const pwd = passwordIssues(password)
    if (pwd) fieldErrors.password = pwd
    if (Object.keys(fieldErrors).length) return validationError(fieldErrors)

    const s = db()
    if (s.users.some((u) => u.email === email)) return apiError(409, 'EMAIL_TAKEN', 'Este e-mail já está em uso.', { fieldErrors: { email: 'Este e-mail já está em uso.' } })
    if (s.users.some((u) => u.username === username)) return apiError(409, 'USERNAME_TAKEN', 'Este nome de usuário já está em uso.', { fieldErrors: { username: 'Este nome de usuário já está em uso.' } })

    const id = uid('usr')
    const salt = uid('salt')
    const user: DbUser = { id, username, displayName: username, email, salt, passwordHash: await hashPassword(password, salt), ensName: null, walletNickname: null, avatarUrl: null }
    s.users.push(user)
    s.wallets[id] = { primary: null, secondary: null }
    s.favorites[id] = []
    persist()
    return HttpResponse.json<AuthResponse>(createSession(user), { status: 201 })
  }),

  route('post', '/auth/login', async ({ request }) => {
    const body = await readJson<LoginRequest>(request)
    const email = (body.email ?? '').trim().toLowerCase()
    const password = body.password ?? ''
    const fieldErrors: Record<string, string> = {}
    if (!EMAIL_RE.test(email)) fieldErrors.email = 'Informe um e-mail válido.'
    if (!password) fieldErrors.password = 'Informe sua senha.'
    if (Object.keys(fieldErrors).length) return validationError(fieldErrors)
    const user = db().users.find((u) => u.email === email)
    if (!user || (await hashPassword(password, user.salt)) !== user.passwordHash) {
      return apiError(401, 'INVALID_CREDENTIALS', 'E-mail ou senha incorretos.')
    }
    return HttpResponse.json<AuthResponse>(createSession(user))
  }),

  route('get', '/auth/session', ({ request }) => {
    const user = requireUser(request)
    const token = bearer(request)!
    const session = db().sessions.find((s) => s.token === token)!
    return HttpResponse.json<Session>({ user: toPublicUser(user), expiresAt: new Date(session.expiresAt).toISOString() })
  }),

  route('post', '/auth/logout', ({ request }) => {
    const token = bearer(request)
    const s = db()
    s.sessions = s.sessions.filter((x) => x.token !== token)
    persist()
    return new HttpResponse(null, { status: 204 })
  }),
]
