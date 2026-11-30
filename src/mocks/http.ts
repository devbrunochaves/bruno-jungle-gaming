import { delay, HttpResponse } from 'msw'
import type { ApiErrorBody, ApiErrorCode } from '@/contracts'
import { createRng } from './config'
import { db, persist, type DbUser } from './db'

export const API = '/api'

let rng = createRng(42)
let rngSeed = 42

export function reseedRng(seed: number) {
  rng = createRng(seed)
  rngSeed = seed
}

export function apiError(status: number, code: ApiErrorCode, message: string, extra: Omit<ApiErrorBody['error'], 'code' | 'message'> = {}) {
  return HttpResponse.json<ApiErrorBody>({ error: { code, message, ...extra } }, { status })
}

export function validationError(fieldErrors: Record<string, string>, message = 'Verifique os campos destacados.') {
  return apiError(422, 'VALIDATION_ERROR', message, { fieldErrors })
}

/**
 * Aplica as condições de rede do cenário atual: latência determinística e
 * regras de falha (HTTP, erro de rede, timeout). Retorna uma Response quando
 * a requisição deve falhar; caso contrário `null`.
 */
export async function applyNetworkConditions(request: Request): Promise<Response | null> {
  const s = db()
  if (s.config.seed !== rngSeed) reseedRng(s.config.seed)
  const url = new URL(request.url)
  if (url.pathname.startsWith(`${API}/__mock`)) return null

  const { min, max } = s.config.latency
  const ms = Math.round(min + rng() * Math.max(0, max - min))

  for (let i = 0; i < s.config.faults.length; i++) {
    const rule = s.config.faults[i]
    if (rule.method !== '*' && rule.method !== request.method) continue
    if (rule.exact ? url.pathname !== rule.path : !url.pathname.startsWith(rule.path)) continue
    const hits = s.faultHits[i] ?? 0
    if (rule.times !== undefined && hits >= rule.times) continue
    s.faultHits[i] = hits + 1
    persist()
    await delay(rule.delayMs ?? ms)
    if (rule.type === 'network') return HttpResponse.error()
    if (rule.type === 'timeout') return null // atraso aplicado; segue fluxo normal
    return apiError(rule.status ?? 500, (rule.code as ApiErrorCode) ?? 'INTERNAL_ERROR', rule.message ?? 'Falha simulada.')
  }

  await delay(ms)
  return null
}

export function bearer(request: Request): string | null {
  const h = request.headers.get('Authorization')
  return h?.startsWith('Bearer ') ? h.slice(7) : null
}

/** Resolve o usuário autenticado ou lança 401 (sem sessão / sessão expirada). */
export function requireUser(request: Request): DbUser {
  const token = bearer(request)
  if (!token) throw apiError(401, 'UNAUTHENTICATED', 'Faça login para continuar.')
  const s = db()
  const session = s.sessions.find((x) => x.token === token)
  if (!session) throw apiError(401, 'SESSION_EXPIRED', 'Sua sessão expirou. Entre novamente.')
  if (session.expiresAt < Date.now()) {
    s.sessions = s.sessions.filter((x) => x.token !== token)
    persist()
    throw apiError(401, 'SESSION_EXPIRED', 'Sua sessão expirou. Entre novamente.')
  }
  const user = s.users.find((u) => u.id === session.userId)
  if (!user) throw apiError(401, 'SESSION_EXPIRED', 'Sua sessão expirou. Entre novamente.')
  return user
}

/** Usuário opcional (rotas públicas que variam com a sessão). Sessão inválida → 401. */
export function optionalUser(request: Request): DbUser | null {
  return bearer(request) ? requireUser(request) : null
}

export async function readJson<T>(request: Request): Promise<Partial<T>> {
  try {
    return (await request.json()) as Partial<T>
  } catch {
    return {}
  }
}

export async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

/** Serialização estável (chaves ordenadas) para hashes de corpo/cotação. */
export function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`
  if (value && typeof value === 'object') {
    return `{${Object.keys(value as object)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stableStringify((value as Record<string, unknown>)[k])}`)
      .join(',')}}`
  }
  return JSON.stringify(value)
}
