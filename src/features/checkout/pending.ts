import type { CreateOrderRequest } from '@/contracts'
import { storage } from '@/lib/storage'

/**
 * Tentativa de compra em andamento, persistida para recuperação após refresh,
 * queda de conexão ou timeout. A mesma chave de idempotência é reutilizada
 * em todas as retentativas → nunca cria um segundo pedido.
 */
export interface PendingCheckout {
  userId: string
  idempotencyKey: string
  body: CreateOrderRequest
  orderId: string | null
  createdAt: number
}

const KEY = 'kurio:pending-checkout'

export const pendingCheckout = {
  get(userId: string): PendingCheckout | null {
    const p = storage.getJson<PendingCheckout>(KEY)
    return p && p.userId === userId ? p : null
  },
  set(p: PendingCheckout) {
    storage.setJson(KEY, p)
  },
  clear() {
    storage.remove(KEY)
  },
}
