import { http, HttpResponse } from 'msw'
import type { MockConfig, ScenarioId } from '../config'
import { presetFor, SCENARIOS } from '../config'
import { db, persist, resetDb, setConfig } from '../db'
import { API } from '../http'
import { connectionCount, dropConnections, replayLastEvent, sendStaleEvent } from '../realtime'
import { findEdition, resolveOrder, updateNft } from '../services'

/**
 * Endpoints de controle do mock (sem latência/falhas). Usados pelo painel de
 * mocks e pelos testes Playwright via `fetch` no navegador (passam pelo MSW).
 */
export const adminHandlers = [
  http.get(`${API}/__mock/state`, () => {
    const s = db()
    return HttpResponse.json({ config: s.config, scenarios: SCENARIOS, sockets: connectionCount(), orders: s.orders.length })
  }),

  http.post(`${API}/__mock/reset`, async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as { scenario?: ScenarioId }
    await resetDb(body.scenario ?? 'default')
    return HttpResponse.json({ ok: true, config: db().config })
  }),

  http.post(`${API}/__mock/scenario`, async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as { scenario?: ScenarioId }
    const preset = presetFor(body.scenario ?? 'default')
    setConfig(preset)
    return HttpResponse.json({ ok: true, config: db().config })
  }),

  http.patch(`${API}/__mock/config`, async ({ request }) => {
    const patch = (await request.json().catch(() => ({}))) as Partial<MockConfig>
    setConfig(patch)
    return HttpResponse.json({ ok: true, config: db().config })
  }),

  http.post(`${API}/__mock/nfts/:id`, async ({ params, request }) => {
    const body = (await request.json().catch(() => ({}))) as { editionId: string; price?: string; available?: number }
    const nft = updateNft(String(params.id), [body])
    return nft ? HttpResponse.json({ ok: true, version: nft.version }) : HttpResponse.json({ ok: false }, { status: 404 })
  }),

  http.post(`${API}/__mock/nfts/:id/bump-price`, ({ params }) => {
    const nft = db().nfts.find((n) => n.id === params.id)
    if (!nft) return HttpResponse.json({ ok: false }, { status: 404 })
    const patches = nft.editions.map((e) => ({ editionId: e.id, price: (Number(e.price) + 0.1).toFixed(2) }))
    updateNft(nft.id, patches)
    return HttpResponse.json({ ok: true, version: nft.version })
  }),

  http.post(`${API}/__mock/cart-items/bump-price`, () => {
    // Altera o preço do primeiro item de qualquer carrinho de usuário logado.
    const cart = db().carts.find((c) => c.items.length)
    const item = cart?.items[0]
    const ed = item && findEdition(item.nftId, item.editionId)
    if (!item || !ed) return HttpResponse.json({ ok: false }, { status: 404 })
    const nft = updateNft(item.nftId, [{ editionId: item.editionId, price: (Number(ed.price) + 0.15).toFixed(2) }])
    return HttpResponse.json({ ok: true, nftId: item.nftId, version: nft?.version })
  }),

  http.post(`${API}/__mock/socket/drop`, async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as { downtimeMs?: number }
    return HttpResponse.json({ ok: true, dropped: dropConnections(body.downtimeMs ?? 0) })
  }),

  http.post(`${API}/__mock/socket/replay`, async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as { type?: 'nft.updated' | 'order.updated' }
    return HttpResponse.json({ ok: true, event: replayLastEvent(body.type) })
  }),

  http.post(`${API}/__mock/socket/stale`, async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as { type?: 'nft.updated' | 'order.updated' }
    return HttpResponse.json({ ok: true, event: sendStaleEvent(body.type) })
  }),

  http.post(`${API}/__mock/sessions/expire`, () => {
    const s = db()
    s.sessions.forEach((x) => (x.expiresAt = Date.now() - 1))
    persist()
    return HttpResponse.json({ ok: true })
  }),

  http.post(`${API}/__mock/orders/:id/resolve`, ({ params }) => {
    resolveOrder(String(params.id))
    return HttpResponse.json({ ok: true })
  }),
]
