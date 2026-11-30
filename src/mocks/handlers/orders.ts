import { delay, HttpResponse } from 'msw'
import type { CreateOrderRequest, Network, Order, WalletRole } from '@/contracts'
import { IDEMPOTENCY_HEADER } from '@/contracts'
import { uid } from '@/lib/ids'
import { db, persist, type DbOrder } from '../db'
import { apiError, readJson, requireUser, sha256, stableStringify, validationError } from '../http'
import { computeQuote, getOrCreateCart, publicOrder, schedulePayment, updateNft } from '../services'
import { route } from './route'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const NETWORKS: Network[] = ['ethereum', 'polygon', 'solana']
const PROVIDER_LABEL = { metamask: 'MetaMask', walletconnect: 'WalletConnect', coinbase: 'Coinbase Wallet' } as const

export const orderHandlers = [
  route('post', '/orders', async ({ request }) => {
    const user = requireUser(request)
    const key = request.headers.get(IDEMPOTENCY_HEADER)
    if (!key) return apiError(400, 'VALIDATION_ERROR', `Cabeçalho ${IDEMPOTENCY_HEADER} obrigatório.`)
    const body = await readJson<CreateOrderRequest>(request)
    const bodyHash = await sha256(stableStringify(body))
    const s = db()

    // Idempotência: mesma chave + mesmo conteúdo → mesmo pedido; conteúdo diferente → conflito.
    const record = s.idempotency.find((r) => r.key === key && r.userId === user.id)
    if (record) {
      if (record.bodyHash !== bodyHash) return apiError(409, 'IDEMPOTENCY_CONFLICT', 'Esta chave de idempotência já foi usada com outro conteúdo.')
      const existing = s.orders.find((o) => o.id === record.orderId)!
      return HttpResponse.json<Order>(publicOrder(existing), { status: 200, headers: { 'Idempotent-Replayed': 'true' } })
    }

    const fieldErrors: Record<string, string> = {}
    const buyer = body.buyer ?? { displayName: '', username: '', email: '', note: null }
    if (!buyer.displayName || buyer.displayName.trim().length < 2) fieldErrors.displayName = 'Informe o nome de exibição.'
    if (!buyer.username || !/^[a-z0-9_.]{3,20}$/.test(buyer.username.trim())) fieldErrors.username = 'Nome de usuário inválido.'
    if (!EMAIL_RE.test(buyer.email ?? '')) fieldErrors.email = 'Informe um e-mail válido.'
    if (buyer.note && buyer.note.length > 280) fieldErrors.note = 'Máximo de 280 caracteres.'
    if (!body.provider || !(body.provider in PROVIDER_LABEL)) fieldErrors.provider = 'Selecione como conectar a carteira.'
    if (!body.network || !NETWORKS.includes(body.network)) fieldErrors.network = 'Selecione uma rede.'
    if (body.walletRole !== 'primary' && body.walletRole !== 'secondary') fieldErrors.walletRole = 'Selecione uma carteira.'
    if (Object.keys(fieldErrors).length) return validationError(fieldErrors)

    const wallet = s.wallets[user.id]?.[body.walletRole as WalletRole]
    if (!wallet) return validationError({ walletRole: 'Cadastre esta carteira antes de pagar.' })
    if (!wallet.connected) return apiError(409, 'WALLET_NOT_CONNECTED', 'Conecte a carteira antes de confirmar a compra.')

    const cart = getOrCreateCart(user, request)
    const quote = await computeQuote(cart, body.network!)
    if (!quote.lines.length) return apiError(409, 'QUOTE_STALE', 'Seu carrinho está vazio.', { details: { quote } })
    if (quote.fingerprint !== body.quoteFingerprint) {
      return apiError(409, 'QUOTE_STALE', 'Preços, disponibilidade, cupom ou taxas mudaram. Revise e confirme novamente.', { details: { quote } })
    }
    if (!quote.purchasable) return apiError(409, 'AVAILABILITY_CONFLICT', 'Alguns itens não estão mais disponíveis na quantidade escolhida.', { details: { quote } })

    const now = new Date().toISOString()
    const order: DbOrder = {
      id: uid('ord'),
      status: 'pending',
      version: 1,
      createdAt: now,
      updatedAt: now,
      lines: quote.lines,
      coupon: quote.coupon,
      subtotal: quote.subtotal,
      discount: quote.discount,
      networkFee: quote.networkFee,
      total: quote.total,
      network: quote.network,
      wallet: { role: wallet.role, provider: body.provider!, label: PROVIDER_LABEL[body.provider!], address: wallet.address },
      buyer: { displayName: buyer.displayName.trim(), username: buyer.username.trim(), email: buyer.email.trim(), note: buyer.note?.trim() || null },
      transactionHash: null,
      explorerUrl: null,
      declineReason: null,
      userId: user.id,
      idempotencyKey: key,
      reservations: quote.lines.map((l) => ({ nftId: l.nftId, editionId: l.editionId, quantity: l.quantity, itemId: l.itemId })),
    }
    s.orders.push(order)
    s.idempotency.push({ key, userId: user.id, bodyHash, orderId: order.id })
    persist()
    // Reserva de estoque (emite nft.updated para todos os clientes)
    for (const r of order.reservations) updateNft(r.nftId, [{ editionId: r.editionId, availableDelta: -r.quantity }])
    schedulePayment(order.id)

    if (s.config.orderCreateTimeout && !s.flags.orderTimeout) {
      s.flags.orderTimeout = true
      persist()
      // Pedido já criado; a resposta só chega depois do timeout do cliente.
      await delay(15_000)
    }
    return HttpResponse.json<Order>(publicOrder(order), { status: 201 })
  }),

  route('get', '/orders', ({ request }) => {
    const user = requireUser(request)
    const status = new URL(request.url).searchParams.get('status')
    const orders = db()
      .orders.filter((o) => o.userId === user.id && (!status || o.status === status))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(publicOrder)
    return HttpResponse.json<Order[]>(orders)
  }),

  route<{ id: string }>('get', '/orders/:id', ({ request, params }) => {
    const user = requireUser(request)
    const order = db().orders.find((o) => o.id === params.id)
    // Pedidos de outro usuário respondem 404 para não revelar existência.
    if (!order || order.userId !== user.id) return apiError(404, 'NOT_FOUND', 'Pedido não encontrado.')
    if (order.status === 'pending') schedulePayment(order.id)
    return HttpResponse.json<Order>(publicOrder(order))
  }),
]
