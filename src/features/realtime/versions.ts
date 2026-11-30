/**
 * Registro de versões e eventos já processados.
 * - Deduplicação por `event.id`.
 * - Ordenação por `version`: um evento só é aplicado se for mais novo que a
 *   última versão conhecida do recurso (vinda do REST ou de outro evento).
 */
const versions = new Map<string, number>()
const seen = new Set<string>()
const seenOrder: string[] = []

const key = (type: string, id: string) => `${type}:${id}`

export function observeVersion(type: string, id: string, version: number) {
  const k = key(type, id)
  if (version > (versions.get(k) ?? 0)) versions.set(k, version)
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
