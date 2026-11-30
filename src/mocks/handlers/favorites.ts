import { HttpResponse } from 'msw'
import type { FavoritesResponse } from '@/contracts'
import { db, persist } from '../db'
import { apiError, requireUser } from '../http'
import { route } from './route'

export const favoriteHandlers = [
  route('get', '/favorites', ({ request }) => {
    const user = requireUser(request)
    return HttpResponse.json<FavoritesResponse>({ nftIds: db().favorites[user.id] ?? [] })
  }),
  route<{ nftId: string }>('put', '/favorites/:nftId', ({ request, params }) => {
    const user = requireUser(request)
    const s = db()
    if (!s.nfts.some((n) => n.id === params.nftId)) return apiError(404, 'NOT_FOUND', 'NFT não encontrado.')
    const list = new Set(s.favorites[user.id] ?? [])
    list.add(params.nftId)
    s.favorites[user.id] = [...list]
    persist()
    return HttpResponse.json<FavoritesResponse>({ nftIds: s.favorites[user.id] })
  }),
  route<{ nftId: string }>('delete', '/favorites/:nftId', ({ request, params }) => {
    const user = requireUser(request)
    const s = db()
    s.favorites[user.id] = (s.favorites[user.id] ?? []).filter((id) => id !== params.nftId)
    persist()
    return HttpResponse.json<FavoritesResponse>({ nftIds: s.favorites[user.id] })
  }),
]
