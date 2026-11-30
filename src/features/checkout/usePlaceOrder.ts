import { useCallback, useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { CreateOrderRequest, Order, Quote } from '@/contracts'
import { api } from '@/api/endpoints'
import { qk } from '@/app/queryKeys'
import { toApiError, type ApiError } from '@/api/client'
import { uid } from '@/lib/ids'
import { observeVersion } from '@/features/realtime/versions'
import { pendingCheckout } from './pending'

const MAX_ATTEMPTS = 3

/**
 * Criação idempotente do pedido.
 * - Um único envio em voo (cliques repetidos são ignorados).
 * - Retentativa automática apenas para falhas transitórias (timeout/rede/5xx),
 *   sempre com a MESMA chave de idempotência e o MESMO corpo.
 * - Estado pendente persistido: refresh/reconexão retomam o mesmo pedido.
 */
export function usePlaceOrder(userId: string, cartScope: string) {
  const queryClient = useQueryClient()
  const inFlight = useRef(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<ApiError | null>(null)
  const [orderId, setOrderId] = useState<string | null>(() => pendingCheckout.get(userId)?.orderId ?? null)

  const orderQuery = useQuery<Order>({
    queryKey: qk.order(userId, orderId ?? 'none'),
    queryFn: async ({ signal }) => {
      const o = await api.orders.get(orderId!, { signal })
      observeVersion('order', o.id, o.version)
      return o
    },
    enabled: !!orderId,
    // Fallback ao Socket.IO: enquanto pendente, consulta periodicamente.
    refetchInterval: (q) => (q.state.data?.status === 'pending' ? 4000 : false),
  })

  const send = useCallback(
    async (attempt: { idempotencyKey: string; body: CreateOrderRequest }) => {
      if (inFlight.current) return
      inFlight.current = true
      setSubmitting(true)
      setError(null)
      try {
        let lastError: ApiError | null = null
        for (let i = 0; i < MAX_ATTEMPTS; i++) {
          try {
            const order = await api.orders.create(attempt.body, attempt.idempotencyKey)
            observeVersion('order', order.id, order.version)
            queryClient.setQueryData(qk.order(userId, order.id), order)
            pendingCheckout.set({ userId, ...attempt, orderId: order.id, createdAt: Date.now() })
            setOrderId(order.id)
            return order
          } catch (err) {
            lastError = toApiError(err)
            if (!lastError.isTransient) break
            await new Promise((r) => setTimeout(r, 600 * (i + 1)))
          }
        }
        if (lastError) {
          // Falha definitiva (não transitória): a tentativa é descartada.
          // Falha transitória persistente: mantém a tentativa para recuperação.
          if (!lastError.isTransient) pendingCheckout.clear()
          if (lastError.code === 'QUOTE_STALE' || lastError.code === 'AVAILABILITY_CONFLICT') {
            const fresh = (lastError.details as { quote?: Quote } | undefined)?.quote
            if (fresh) queryClient.setQueryData([...qk.quote(cartScope, fresh.network, 'checkout'), fresh.cartVersion], fresh)
            queryClient.invalidateQueries({ queryKey: ['quote', cartScope] })
            queryClient.invalidateQueries({ queryKey: qk.cart(cartScope) })
          }
          setError(lastError)
        }
        return null
      } finally {
        inFlight.current = false
        setSubmitting(false)
      }
    },
    [queryClient, userId, cartScope],
  )

  /** Inicia uma NOVA tentativa de compra (nova chave). */
  const placeOrder = useCallback(
    (body: CreateOrderRequest) => {
      if (inFlight.current) return
      const attempt = { idempotencyKey: uid('idem'), body }
      pendingCheckout.set({ userId, ...attempt, orderId: null, createdAt: Date.now() })
      return send(attempt)
    },
    [send, userId],
  )

  // Recuperação: havia uma tentativa sem resposta (timeout/refresh) → reenvia com a mesma chave.
  const recovered = useRef(false)
  useEffect(() => {
    if (recovered.current) return
    recovered.current = true
    const pending = pendingCheckout.get(userId)
    if (pending && !pending.orderId) void send({ idempotencyKey: pending.idempotencyKey, body: pending.body })
  }, [send, userId])

  const order = orderQuery.data ?? null
  useEffect(() => {
    if (order && order.status !== 'pending') pendingCheckout.clear()
  }, [order])

  const reset = useCallback(() => {
    pendingCheckout.clear()
    setOrderId(null)
    setError(null)
  }, [])

  return { placeOrder, retry: send, submitting, error, order, orderId, orderLoading: orderQuery.isPending && !!orderId, reset }
}
