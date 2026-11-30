import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import { toApiError } from '@/api/client'

/**
 * Propaga erros retornados pela API para os campos do formulário.
 * Retorna a mensagem geral (para exibir num alerta) quando não houver campo associado.
 */
export function applyApiErrors<T extends FieldValues>(err: unknown, setError: UseFormSetError<T>, map: Record<string, Path<T>> = {}): string | null {
  const e = toApiError(err)
  const entries = Object.entries(e.fieldErrors)
  let firstField = true
  for (const [field, message] of entries) {
    const target = (map[field] ?? field) as Path<T>
    setError(target, { type: 'server', message }, { shouldFocus: firstField })
    firstField = false
  }
  return entries.length ? null : e.message
}

/** Aceita apenas redirecionamentos internos (evita open redirect). */
export function safeRedirect(target: string | undefined): string {
  if (!target || !target.startsWith('/') || target.startsWith('//')) return '/'
  if (target.startsWith('/login') || target.startsWith('/register')) return '/'
  return target
}

/** Destino ao fechar o modal de login: volta para páginas públicas, nunca para privadas. */
export function closeTarget(redirect: string | undefined): string {
  const target = safeRedirect(redirect)
  return ['/checkout', '/orders', '/account'].some((p) => target.startsWith(p)) ? '/cart' : target
}
