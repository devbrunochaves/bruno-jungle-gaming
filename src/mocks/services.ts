import type { Cart, CartItem, Network, NftUpdatedEvent, Order, OrderUpdatedEvent, Quote, QuoteIssue, QuoteLine } from '@/contracts'
import { GUEST_CART_HEADER } from '@/contracts'
import { add, cmp, mul, percent, sub, max as maxEth, min as minEth } from '@/lib/money'
import { uid } from '@/lib/ids'
import { COUPONS, deriveSummaryFields, NETWORK_FEES } from './fixtures'
import { db, persist, type DbCart, type DbOrder, type DbUser } from './db'
import { apiError, sha256, stableStringify } from './http'
import { publish } from './realtime'

/* ------------------------------------------------------------------ NFTs */

export function findNft(id: string) {
  return db().nfts.find((n) => n.id === id)
}

export function findEdition(nftId: string, editionId: string) {
  return findNft(nftId)?.editions.find((e) => e.id === editionId)
}

/**
 * Altera preço/estoque de edições, incrementa a versão do NFT e publica `nft.updated`.
 * Fonte única de mudança: REST e Socket.IO sempre refletem o mesmo estado.
 */
export function updateNft(nftId: string, patches: { editionId: string; price?: string; availableDelta?: number; available?: number }[]) {
  const nft = findNft(nftId)
  if (!nft) return null
  const changes = new Set<'price' | 'availability'>()
  for (const p of patches) {
    const ed = nft.editions.find((e) => e.id === p.editionId)
    if (!ed) continue
    if (p.price !== undefined && p.price !== ed.price) {
      ed.price = p.price
      changes.add('price')
    }
    const nextAvailable = p.available ?? (p.availableDelta !== undefined ? Math.max(0, ed.available + p.availableDelta) : ed.available)
    if (nextAvailable !== ed.available) {
      ed.available = nextAvailable
      changes.add('availability')
    }
  }
  if (!changes.size) return nft
  const summary = deriveSummaryFields(nft.editions)
  nft.price = summary.price
  nft.available = summary.available
  nft.version += 1
  persist()
  publish<NftUpdatedEvent>({
    type: 'nft.updated',
    resource: { type: 'nft', id: nft.id },
    version: nft.version,
    userId: null,
    data: {
      price: nft.price,
      available: nft.available,
      editions: nft.editions.map((e) => ({ id: e.id, price: e.price, available: e.available })),
      changes: [...changes],
    },
  })
  return nft
}

/* ------------------------------------------------------------------ Cart */

export function guestCartId(request: Request): string | null {
  return request.headers.get(GUEST_CART_HEADER)
}

export function getOrCreateCart(user: DbUser | null, request: Request): DbCart {
  const s = db()
  const ownerType = user ? 'user' : 'guest'
  const ownerId = user ? user.id : guestCartId(request)
  if (!ownerId) throw apiError(400, 'VALIDATION_ERROR', `Cabeçalho ${GUEST_CART_HEADER} obrigatório para visitantes.`)
  let cart = s.carts.find((c) => c.ownerType === ownerType && c.ownerId === ownerId)
  if (!cart) {
    cart = { id: uid('cart'), ownerType, ownerId, items: [], couponCode: null, version: 1, updatedAt: new Date().toISOString() }
    s.carts.push(cart)
    persist()
  }
  return cart
}

export function touchCart(cart: DbCart) {
  cart.version += 1
  cart.updatedAt = new Date().toISOString()
  persist()
}

export function cartView(cart: DbCart): Cart {
  const items: CartItem[] = []
  for (const it of cart.items) {
    const nft = findNft(it.nftId)
    const ed = nft?.editions.find((e) => e.id === it.editionId)
    if (!nft || !ed) continue
    items.push({
      id: it.id,
      nftId: it.nftId,
      editionId: it.editionId,
      quantity: it.quantity,
      name: nft.name,
      tokenId: nft.tokenId,
      image: nft.image,
      editionLabel: ed.label,
      unitPrice: ed.price,
      lineTotal: mul(ed.price, it.quantity),
      available: ed.available,
      maxPerOrder: ed.maxPerOrder,
    })
  }
  return { id: cart.id, owner: cart.ownerType, items, couponCode: cart.couponCode, version: cart.version, updatedAt: cart.updatedAt }
}

export function couponStatus(code: string): { ok: true; coupon: (typeof COUPONS)[number] } | { ok: false; reason: 'COUPON_INVALID' | 'COUPON_EXPIRED' } {
  const coupon = COUPONS.find((c) => c.code === code.trim().toUpperCase())
  if (!coupon) return { ok: false, reason: 'COUPON_INVALID' }
  if (new Date(coupon.expiresAt).getTime() < Date.now()) return { ok: false, reason: 'COUPON_EXPIRED' }
  return { ok: true, coupon }
}

/* ----------------------------------------------------------------- Quote */

export async function computeQuote(cart: DbCart, network: Network): Promise<Quote> {
  const view = cartView(cart)
  const issues: QuoteIssue[] = []
  const lines: QuoteLine[] = view.items.map((it) => {
    if (it.available === 0) issues.push({ type: 'SOLD_OUT', itemId: it.id, nftId: it.nftId, message: `${it.name} (edição ${it.editionLabel}) esgotou.` })
    else if (it.quantity > it.available)
      issues.push({ type: 'INSUFFICIENT_AVAILABILITY', itemId: it.id, nftId: it.nftId, message: `${it.name}: restam apenas ${it.available} unidade(s) da edição ${it.editionLabel}.` })
    return {
      itemId: it.id,
      nftId: it.nftId,
      editionId: it.editionId,
      name: it.name,
      tokenId: it.tokenId,
      image: it.image,
      editionLabel: it.editionLabel,
      quantity: it.quantity,
      unitPrice: it.unitPrice,
      lineTotal: it.lineTotal,
    }
  })
  const subtotal = add('0', ...lines.map((l) => l.lineTotal))
  let discount = '0'
  let coupon: Quote['coupon'] = null
  if (cart.couponCode) {
    const status = couponStatus(cart.couponCode)
    if (status.ok) {
      coupon = { code: status.coupon.code, description: status.coupon.description }
      discount = status.coupon.type === 'percent' ? percent(subtotal, Number(status.coupon.value)) : minEth(status.coupon.value, subtotal)
    } else {
      issues.push({ type: 'COUPON_EXPIRED', message: `O cupom ${cart.couponCode} não é mais válido.` })
    }
  }
  const networkFee = lines.length ? NETWORK_FEES[network] : '0'
  const total = add(maxEth(sub(subtotal, discount), '0'), networkFee)
  const fingerprint = (await sha256(stableStringify({ lines: lines.map((l) => [l.itemId, l.editionId, l.quantity, l.unitPrice]), coupon: coupon?.code ?? null, discount, network, networkFee, total }))).slice(0, 16)
  const now = Date.now()
  return {
    id: uid('quote'),
    fingerprint,
    cartVersion: cart.version,
    network,
    lines,
    coupon,
    subtotal,
    discount,
    networkFee,
    total,
    issues,
    purchasable: lines.length > 0 && !issues.some((i) => i.type === 'SOLD_OUT' || i.type === 'INSUFFICIENT_AVAILABILITY'),
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + 5 * 60_000).toISOString(),
  }
}

/* ---------------------------------------------------------------- Orders */

const timers = new Map<string, ReturnType<typeof setTimeout>>()

export function publicOrder(o: DbOrder): Order {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { userId, idempotencyKey, reservations, ...order } = o
  return order
}

function publishOrder(o: DbOrder) {
  publish<OrderUpdatedEvent>({
    type: 'order.updated',
    resource: { type: 'order', id: o.id },
    version: o.version,
    userId: o.userId,
    data: { order: publicOrder(o) },
  })
}

export function resolveOrder(orderId: string) {
  const s = db()
  const order = s.orders.find((o) => o.id === orderId)
  if (!order || order.status !== 'pending') return
  timers.delete(orderId)
  const now = new Date().toISOString()
  if (s.config.paymentOutcome === 'decline') {
    order.status = 'declined'
    order.declineReason = 'A carteira recusou a assinatura da transação.'
    // Devolve as reservas de estoque
    for (const r of order.reservations) updateNft(r.nftId, [{ editionId: r.editionId, availableDelta: r.quantity }])
  } else {
    order.status = 'confirmed'
    const bytes = crypto.getRandomValues(new Uint8Array(32))
    const hash = `0x${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`
    order.transactionHash = hash
    order.explorerUrl = `https://sepolia.etherscan.io/tx/${hash}`
    // Remove do carrinho apenas os itens e quantidades comprados
    const cart = s.carts.find((c) => c.ownerType === 'user' && c.ownerId === order.userId)
    if (cart) {
      for (const r of order.reservations) {
        const item = cart.items.find((i) => i.nftId === r.nftId && i.editionId === r.editionId)
        if (!item) continue
        item.quantity -= r.quantity
      }
      cart.items = cart.items.filter((i) => i.quantity > 0)
      if (!cart.items.length) cart.couponCode = null
      touchCart(cart)
    }
  }
  order.version += 1
  order.updatedAt = now
  persist()
  publishOrder(order)
}

export function schedulePayment(orderId: string) {
  const s = db()
  const order = s.orders.find((o) => o.id === orderId)
  if (!order || order.status !== 'pending' || timers.has(orderId)) return
  const due = new Date(order.createdAt).getTime() + s.config.paymentDelayMs
  const wait = Math.max(0, due - Date.now())
  timers.set(orderId, setTimeout(() => resolveOrder(orderId), wait))
}

/** Após refresh, retoma a simulação dos pedidos pendentes. */
export function resumePendingOrders() {
  for (const o of db().orders) if (o.status === 'pending') schedulePayment(o.id)
}

export { publishOrder, cmp }
