import axios, { AxiosError, type AxiosRequestConfig } from 'axios'
import type { ApiErrorBody, ApiErrorCode } from '@/contracts'
import { GUEST_CART_HEADER } from '@/contracts'
import { uid } from '@/lib/ids'
import { storage } from '@/lib/storage'
import { mocksReady } from '@/lib/mockReady'

/* ----------------------------------------------------------- Credentials */

const TOKEN_KEY = 'kurio:token'
const GUEST_KEY = 'kurio:guest-cart-id'

type Listener = () => void
const tokenListeners = new Set<Listener>()
let currentToken: string | null = storage.get(TOKEN_KEY)

export const tokenStore = {
  get: () => currentToken,
  set(token: string | null) {
    currentToken = token
    if (token) storage.set(TOKEN_KEY, token)
    else storage.remove(TOKEN_KEY)
    tokenListeners.forEach((l) => l())
  },
  subscribe(listener: Listener) {
    tokenListeners.add(listener)
    return () => {
      tokenListeners.delete(listener)
    }
  },
}

export const guestCart = {
  id(): string {
    let id = storage.get(GUEST_KEY)
    if (!id) {
      id = uid('guest')
      storage.set(GUEST_KEY, id)
    }
    return id
  },
  rotate() {
    storage.set(GUEST_KEY, uid('guest'))
  },
}

/* ---------------------------------------------------------------- Errors */

export class ApiError extends Error {
  readonly status: number
  readonly code: ApiErrorCode
  readonly fieldErrors: Record<string, string>
  readonly details: unknown

  constructor(status: number, code: ApiErrorCode, message: string, fieldErrors: Record<string, string> = {}, details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fieldErrors = fieldErrors
    this.details = details
  }

  /** Falhas transitórias: podem ser tentadas novamente sem efeito colateral. */
  get isTransient() {
    return this.code === 'NETWORK_ERROR' || this.code === 'TIMEOUT' || this.status >= 500
  }

  get isAuthError() {
    return this.code === 'SESSION_EXPIRED' || this.code === 'UNAUTHENTICATED'
  }
}

export function isApiError(e: unknown): e is ApiError {
  return e instanceof ApiError
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  if (axios.isCancel(error)) return new ApiError(0, 'NETWORK_ERROR', 'Requisição cancelada.')
  if (error instanceof AxiosError) {
    if (error.code === AxiosError.ECONNABORTED || error.code === AxiosError.ETIMEDOUT) {
      return new ApiError(0, 'TIMEOUT', 'O servidor demorou para responder. Tente novamente.')
    }
    const body = error.response?.data as ApiErrorBody | undefined
    if (error.response && body?.error) {
      return new ApiError(error.response.status, body.error.code, body.error.message, body.error.fieldErrors, body.error.details)
    }
    if (error.response) return new ApiError(error.response.status, 'INTERNAL_ERROR', 'Ocorreu um erro inesperado.')
    return new ApiError(0, 'NETWORK_ERROR', 'Sem conexão com o servidor. Verifique sua rede.')
  }
  return new ApiError(0, 'INTERNAL_ERROR', error instanceof Error ? error.message : 'Erro desconhecido.')
}

/* --------------------------------------------------------- Session events */

const expiredListeners = new Set<(err: ApiError) => void>()
export const sessionEvents = {
  onExpired(fn: (err: ApiError) => void) {
    expiredListeners.add(fn)
    return () => {
      expiredListeners.delete(fn)
    }
  },
}

/* ---------------------------------------------------------------- Client */

export const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: Number(import.meta.env.VITE_API_TIMEOUT_MS || 8000),
  headers: { 'Content-Type': 'application/json' },
})

http.interceptors.request.use(async (config) => {
  await mocksReady
  const token = tokenStore.get()
  if (token) config.headers.set('Authorization', `Bearer ${token}`)
  else config.headers.set(GUEST_CART_HEADER, guestCart.id())
  return config
})

http.interceptors.response.use(
  (res) => res,
  (error) => {
    const apiError = toApiError(error)
    const sentToken = (error as AxiosError).config?.headers?.Authorization
    // Só trata como expiração se a requisição foi feita com a sessão atual.
    if (apiError.isAuthError && sentToken && sentToken === `Bearer ${tokenStore.get()}`) {
      expiredListeners.forEach((l) => l(apiError))
    }
    return Promise.reject(apiError)
  },
)

export async function request<T>(config: AxiosRequestConfig): Promise<T> {
  const res = await http.request<T>(config)
  return res.data
}
