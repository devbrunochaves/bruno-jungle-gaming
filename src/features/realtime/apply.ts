import type { QueryClient } from '@tanstack/react-query'
import type { Cart, Nft, NftSummary, NftUpdatedEvent, Order, OrderUpdatedEvent, Paginated, RealtimeEvent } from '@/contracts'
import { qk } from '@/app/queryKeys'
import { knownVersion, markSeen, observeVersion } from './versions'
import { noticeStore } from './notices'

export type ApplyResult = 'applied' | 'duplicate' | 'stale' | 'foreign'

interface Ctx {
  userId: string | null
  cartScope: string
  announce: (message: string) => void
}

/**
 * Aplica um evento recebido pelo socket ao cache do TanStack Query.
 * Tolerante a duplicatas e eventos antigos: nunca regride um estado mais novo
 * nem reaplica efeitos.
 */
export function applyRealtimeEvent(queryClient: QueryClient, event: RealtimeEvent, ctx: Ctx): ApplyResult {
  if (event.userId !== null && event.userId !== ctx.userId) return 'foreign'
  if (!markSeen(event.id)) return 'duplicate'
  if (event.version <= knownVersion(event.resource.type, event.resource.id)) return 'stale'
  observeVersion(event.resource.type, event.resource.id, event.version)

  if (event.type === 'nft.updated') applyNft(queryClient, event, ctx)
  else applyOrder(queryClient, event, ctx)
  return 'applied'
}

function applyNft(queryClient: QueryClient, event: NftUpdatedEvent, ctx: Ctx) {
  const { id } = event.resource
  const { price, available, editions } = event.data

  queryClient.setQueryData<Nft>(qk.nfts.detail(id), (old) =>
    old && old.version < event.version
      ? {
          ...old,
          price,
          available,
          version: event.version,
          editions: old.editions.map((e) => {
            const next = editions.find((x) => x.id === e.id)
            return next ? { ...e, price: next.price, available: next.available } : e
          }),
        }
      : old,
  )

  queryClient.setQueriesData<Paginated<NftSummary>>({ queryKey: qk.nfts.lists }, (page) =>
    page
      ? { ...page, items: page.items.map((n) => (n.id === id && n.version < event.version ? { ...n, price, available, version: event.version } : n)) }
      : page,
  )

  const cart = queryClient.getQueryData<Cart>(qk.cart(ctx.cartScope))
  const affected = cart?.items.filter((i) => i.nftId === id) ?? []
  if (affected.length) {
    noticeStore.push({ nftId: id, name: affected[0].name, changes: event.data.changes, at: Date.now() })
    const what = event.data.changes.includes('price') ? 'O preço' : 'A disponibilidade'
    ctx.announce(`${what} de ${affected[0].name} mudou. O resumo do carrinho foi atualizado.`)
    // O servidor é a fonte da verdade: carrinho e cotação são recalculados.
    queryClient.invalidateQueries({ queryKey: qk.cart(ctx.cartScope) })
    queryClient.invalidateQueries({ queryKey: ['quote', ctx.cartScope] })
  }
}

function applyOrder(queryClient: QueryClient, event: OrderUpdatedEvent, ctx: Ctx) {
  if (!ctx.userId) return
  const order = event.data.order
  queryClient.setQueryData<Order>(qk.order(ctx.userId, order.id), (old) => (!old || old.version < order.version ? order : old))
  if (order.status !== 'pending') {
    queryClient.invalidateQueries({ queryKey: qk.pendingOrders(ctx.userId) })
    queryClient.invalidateQueries({ queryKey: qk.cart(ctx.cartScope) })
    queryClient.invalidateQueries({ queryKey: ['quote', ctx.cartScope] })
  }
}
