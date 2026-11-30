import { keepPreviousData, queryOptions, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { AddCartItemRequest, Cart, Network } from '@/contracts'
import { api } from '@/api/endpoints'
import { qk } from '@/app/queryKeys'
import { toApiError } from '@/api/client'
import { useSession } from '@/features/auth/session'
import { useAnnouncer } from '@/components/announcer'

export const cartQueryOptions = (scope: string) =>
  queryOptions({
    queryKey: qk.cart(scope),
    queryFn: ({ signal }) => api.cart.get({ signal }),
    staleTime: 10_000,
  })

export const quoteQueryOptions = (scope: string, network: Network, stage: 'cart' | 'checkout', cartVersion: number | undefined) =>
  queryOptions({
    queryKey: [...qk.quote(scope, network, stage), cartVersion ?? 0] as const,
    queryFn: ({ signal }) => api.cart.quote(network, stage, { signal }),
    staleTime: 15_000,
    placeholderData: keepPreviousData,
  })

/** Mutations do carrinho: o servidor devolve o carrinho atualizado (fonte da verdade). */
export function useCartMutations() {
  const queryClient = useQueryClient()
  const { cartScope } = useSession()
  const announce = useAnnouncer()

  const onCart = (cart: Cart) => {
    queryClient.setQueryData(qk.cart(cartScope), cart)
    queryClient.invalidateQueries({ queryKey: ['quote', cartScope] })
  }
  const onError = (err: unknown) => {
    const e = toApiError(err)
    toast.error(e.message)
    announce(e.message)
    // Conflitos de disponibilidade: recarrega o estado real.
    if (e.code === 'AVAILABILITY_CONFLICT' || e.code === 'EDITION_UNAVAILABLE' || e.code === 'NOT_FOUND') {
      queryClient.invalidateQueries({ queryKey: qk.cart(cartScope) })
      queryClient.invalidateQueries({ queryKey: ['nfts'] })
    }
  }

  const add = useMutation({
    mutationFn: (body: AddCartItemRequest) => api.cart.addItem(body),
    onSuccess: (cart) => {
      onCart(cart)
      announce('Item adicionado ao carrinho.')
    },
    onError,
  })
  const update = useMutation({
    mutationFn: ({ itemId, quantity }: { itemId: string; quantity: number }) => api.cart.updateItem(itemId, quantity),
    onSuccess: (cart) => {
      onCart(cart)
      announce('Quantidade atualizada.')
    },
    onError,
  })
  const remove = useMutation({
    mutationFn: (itemId: string) => api.cart.removeItem(itemId),
    onSuccess: (cart) => {
      onCart(cart)
      announce('Item removido do carrinho.')
    },
    onError,
  })
  const applyCoupon = useMutation({
    mutationFn: (code: string) => api.cart.applyCoupon(code),
    onSuccess: (cart) => {
      onCart(cart)
      announce(`Cupom ${cart.couponCode} aplicado.`)
    },
  })
  const removeCoupon = useMutation({
    mutationFn: () => api.cart.removeCoupon(),
    onSuccess: (cart) => {
      onCart(cart)
      announce('Cupom removido.')
    },
    onError,
  })
  return { add, update, remove, applyCoupon, removeCoupon }
}
