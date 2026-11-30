import { queryOptions } from '@tanstack/react-query'
import { api } from '@/api/endpoints'
import { qk } from '@/app/queryKeys'

export const walletsQueryOptions = (userId: string) =>
  queryOptions({
    queryKey: qk.wallets(userId),
    queryFn: ({ signal }) => api.wallets.get({ signal }),
  })

export const profileQueryOptions = (userId: string) =>
  queryOptions({
    queryKey: qk.profile(userId),
    queryFn: ({ signal }) => api.me.get({ signal }),
  })
