import { HttpResponse } from 'msw'
import type { AddCartItemRequest, ApplyCouponRequest, Cart, MergeCartRequest, Network, Quote, UpdateCartItemRequest } from '@/contracts'
import { uid } from '@/lib/ids'
import { db, persist } from '../db'
import { apiError, optionalUser, readJson, requireUser, validationError } from '../http'
import { cartView, computeQuote, couponStatus, findEdition, findNft, getOrCreateCart, touchCart, updateNft } from '../services'
import { route } from './route'

const NETWORKS: Network[] = ['ethereum', 'polygon', 'solana']

function limitFor(nftId: string, editionId: string) {
  const ed = findEdition(nftId, editionId)
  return ed ? Math.min(ed.available, ed.maxPerOrder) : 0
}

export const cartHandlers = [
  route('get', '/cart', ({ request }) => {
    const cart = getOrCreateCart(optionalUser(request), request)
    return HttpResponse.json<Cart>(cartView(cart))
  }),

  route('post', '/cart/items', async ({ request }) => {
    const cart = getOrCreateCart(optionalUser(request), request)
    const body = await readJson<AddCartItemRequest>(request)
    const quantity = Number(body.quantity)
    if (!Number.isInteger(quantity) || quantity < 1) return validationError({ quantity: 'A quantidade deve ser um número inteiro maior que zero.' })
    const nft = body.nftId ? findNft(body.nftId) : undefined
    if (!nft) return apiError(404, 'NOT_FOUND', 'NFT não encontrado.')
    const edition = nft.editions.find((e) => e.id === body.editionId)
    if (!edition) return apiError(404, 'NOT_FOUND', 'Edição não encontrada.')
    if (edition.available === 0) return apiError(409, 'EDITION_UNAVAILABLE', `A edição ${edition.label} está esgotada.`)
    const existing = cart.items.find((i) => i.nftId === nft.id && i.editionId === edition.id)
    const nextQty = (existing?.quantity ?? 0) + quantity
    const limit = Math.min(edition.available, edition.maxPerOrder)
    if (nextQty > limit) {
      return apiError(409, 'AVAILABILITY_CONFLICT', `Limite de ${limit} unidade(s) para a edição ${edition.label}${existing ? ` (você já tem ${existing.quantity} no carrinho)` : ''}.`, { details: { limit, inCart: existing?.quantity ?? 0 } })
    }
    if (existing) existing.quantity = nextQty
    else cart.items.push({ id: uid('item'), nftId: nft.id, editionId: edition.id, quantity })
    touchCart(cart)
    return HttpResponse.json<Cart>(cartView(cart), { status: 201 })
  }),

  route<{ itemId: string }>('patch', '/cart/items/:itemId', async ({ request, params }) => {
    const cart = getOrCreateCart(optionalUser(request), request)
    const item = cart.items.find((i) => i.id === params.itemId)
    if (!item) return apiError(404, 'NOT_FOUND', 'Item não está mais no carrinho.')
    const body = await readJson<UpdateCartItemRequest>(request)
    const quantity = Number(body.quantity)
    if (!Number.isInteger(quantity) || quantity < 1) return validationError({ quantity: 'A quantidade deve ser um número inteiro maior que zero.' })
    const limit = limitFor(item.nftId, item.editionId)
    if (quantity > limit) return apiError(409, 'AVAILABILITY_CONFLICT', limit === 0 ? 'Esta edição esgotou.' : `Limite de ${limit} unidade(s) para esta edição.`, { details: { limit } })
    item.quantity = quantity
    touchCart(cart)
    return HttpResponse.json<Cart>(cartView(cart))
  }),

  route<{ itemId: string }>('delete', '/cart/items/:itemId', ({ request, params }) => {
    const cart = getOrCreateCart(optionalUser(request), request)
    cart.items = cart.items.filter((i) => i.id !== params.itemId)
    if (!cart.items.length) cart.couponCode = null
    touchCart(cart)
    return HttpResponse.json<Cart>(cartView(cart))
  }),

  route('put', '/cart/coupon', async ({ request }) => {
    const cart = getOrCreateCart(optionalUser(request), request)
    const body = await readJson<ApplyCouponRequest>(request)
    const code = (body.code ?? '').trim()
    if (!code) return validationError({ code: 'Digite um código promocional.' })
    if (!cart.items.length) return validationError({ code: 'Adicione itens ao carrinho antes de aplicar um cupom.' })
    const status = couponStatus(code)
    if (!status.ok) {
      const message = status.reason === 'COUPON_EXPIRED' ? 'Este código promocional expirou.' : 'Código promocional inválido.'
      return apiError(422, status.reason, message, { fieldErrors: { code: message } })
    }
    cart.couponCode = status.coupon.code
    touchCart(cart)
    return HttpResponse.json<Cart>(cartView(cart))
  }),

  route('delete', '/cart/coupon', ({ request }) => {
    const cart = getOrCreateCart(optionalUser(request), request)
    cart.couponCode = null
    touchCart(cart)
    return HttpResponse.json<Cart>(cartView(cart))
  }),

  route('post', '/cart/merge', async ({ request }) => {
    const user = requireUser(request)
    const body = await readJson<MergeCartRequest>(request)
    const s = db()
    const userCart = getOrCreateCart(user, request)
    const guest = s.carts.find((c) => c.ownerType === 'guest' && c.ownerId === body.guestCartId)
    if (guest && guest.items.length) {
      for (const gi of guest.items) {
        const existing = userCart.items.find((i) => i.nftId === gi.nftId && i.editionId === gi.editionId)
        const limit = limitFor(gi.nftId, gi.editionId)
        const desired = (existing?.quantity ?? 0) + gi.quantity
        const qty = Math.min(desired, Math.max(limit, existing?.quantity ?? 0))
        if (existing) existing.quantity = qty
        else if (qty > 0) userCart.items.push({ id: uid('item'), nftId: gi.nftId, editionId: gi.editionId, quantity: qty })
      }
      if (!userCart.couponCode && guest.couponCode) userCart.couponCode = guest.couponCode
      s.carts = s.carts.filter((c) => c !== guest)
      touchCart(userCart)
    }
    persist()
    return HttpResponse.json<Cart>(cartView(userCart))
  }),

  route('get', '/cart/quote', async ({ request }) => {
    const url = new URL(request.url)
    const network = (url.searchParams.get('network') ?? 'ethereum') as Network
    if (!NETWORKS.includes(network)) return validationError({ network: 'Rede inválida.' })
    const user = optionalUser(request)
    const cart = getOrCreateCart(user, request)
    const quote = await computeQuote(cart, network)

    // Cenários: alteração de preço/estoque durante o checkout (uma vez por reset).
    const s = db()
    const first = cart.items[0]
    if (url.searchParams.get('stage') === 'checkout' && first && user) {
      if (s.config.priceChangeOnCheckout && !s.flags.priceChanged) {
        s.flags.priceChanged = true
        persist()
        const ed = findEdition(first.nftId, first.editionId)
        if (ed) setTimeout(() => updateNft(first.nftId, [{ editionId: first.editionId, price: (Number(ed.price) + 0.15).toFixed(2) }]), 1500)
      }
      if (s.config.soldOutOnCheckout && !s.flags.soldOut) {
        s.flags.soldOut = true
        persist()
        setTimeout(() => updateNft(first.nftId, [{ editionId: first.editionId, available: 0 }]), 1500)
      }
    }
    return HttpResponse.json<Quote>(quote)
  }),
]
