/**
 * Registro de versões e eventos já processados pelo socket.
 * - Deduplicação por `event.id`.
 * - Ordenação por `version`: um evento só é aplicado se for mais novo que o
 *   último *evento* do mesmo recurso.
 *
 * Respostas REST não alimentam este registro de propósito: cada cache (lista,
 * detalhe, pedido) recebe partes diferentes do mesmo recurso, então "a lista já
 * tem a v2" não significa que o detalhe tenha. A proteção contra regressão fica
 * em cada cache (`keepNewer` nas queries e as checagens de versão em apply.ts).
 */
const versions = new Map<string, number>()
const seen = new Set<string>()
const seenOrder: string[] = []

const key = (type: string, id: string) => `${type}:${id}`

export function observeVersion(type: string, id: string, version: number) {
  const k = key(type, id)
  if (version > (versions.get(k) ?? 0)) versions.set(k, version)
}

/** `structuralSharing` que nunca troca um recurso por uma versão mais antiga. */
export function keepNewer<T extends { version: number }>(old: T | undefined, next: T): T {
  return old && old.version > next.version ? old : next
}

export function knownVersion(type: string, id: string) {
  return versions.get(key(type, id)) ?? 0
}

export function markSeen(eventId: string): boolean {
  if (seen.has(eventId)) return false
  seen.add(eventId)
  seenOrder.push(eventId)
  if (seenOrder.length > 500) seen.delete(seenOrder.shift()!)
  return true
}

export function resetRealtimeRegistry() {
  versions.clear()
  seen.clear()
  seenOrder.length = 0
}
