import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useRouterState } from '@tanstack/react-router'
import { toast } from 'sonner'
import type { FavoritesResponse } from '@/contracts'
import { api } from '@/api/endpoints'
import { qk } from '@/app/queryKeys'
import { toApiError } from '@/api/client'
import { useSession } from '@/features/auth/session'
import { useAnnouncer } from '@/components/announcer'

/**
 * Favoritos persistidos por usuário.
 * Atualização otimista com rollback: o coração muda na hora; se a API falhar,
 * o estado anterior é restaurado e o usuário é avisado.
 */
export function useFavorites() {
  const { user, status } = useSession()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const href = useRouterState({ select: (s) => s.location.href })
  const announce = useAnnouncer()
  const key = user ? qk.favorites(user.id) : ['favorites', 'guest']

  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => api.favorites.list({ signal }),
    enabled: !!user,
  })

  const mutation = useMutation({
    mutationFn: ({ nftId, favorite }: { nftId: string; favorite: boolean; name: string }) => (favorite ? api.favorites.add(nftId) : api.favorites.remove(nftId)),
    onMutate: async ({ nftId, favorite }) => {
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData<FavoritesResponse>(key)
      queryClient.setQueryData<FavoritesResponse>(key, (old) => {
        const ids = new Set(old?.nftIds ?? [])
        if (favorite) ids.add(nftId)
        else ids.delete(nftId)
        return { nftIds: [...ids] }
      })
      return { previous }
    },
    onError: (err, vars, context) => {
      queryClient.setQueryData(key, context?.previous)
      const message = `${toApiError(err).message} O favorito de ${vars.name} foi restaurado.`
      toast.error(message)
      announce(message)
    },
    onSuccess: (data, vars) => {
      queryClient.setQueryData(key, data)
      announce(vars.favorite ? `${vars.name} adicionado aos favoritos.` : `${vars.name} removido dos favoritos.`)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  })

  const ids = new Set(query.data?.nftIds ?? [])

  return {
    ids: query.data?.nftIds ?? [],
    // Sessão ainda sendo restaurada ou lista do usuário ainda não chegou
    isLoading: status === 'loading' || (!!user && query.isPending),
    isFavorite: (nftId: string) => ids.has(nftId),
    toggle: (nftId: string, name: string) => {
      // Com a sessão ainda restaurando, o clique levaria um usuário logado à tela de login
      if (status === 'loading') return
      if (!user) {
        toast.info('Entre na sua conta para salvar favoritos.')
        navigate({ to: '/login', search: { redirect: href, reason: undefined } })
        return
      }
      // Enquanto a lista do servidor não chega, não dá para saber se é "adicionar" ou "remover".
      if (query.isPending) return
      mutation.mutate({ nftId, favorite: !ids.has(nftId), name })
    },
    isPending: (nftId: string) => mutation.isPending && mutation.variables?.nftId === nftId,
  }
}
