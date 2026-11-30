import { useSyncExternalStore } from 'react'

/** Alterações recebidas em tempo real que afetam o carrinho/checkout do usuário. */
export interface NftChangeNotice {
  nftId: string
  name: string
  changes: ('price' | 'availability')[]
  at: number
}

let notices: NftChangeNotice[] = []
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export const noticeStore = {
  push(n: NftChangeNotice) {
    notices = [...notices.filter((x) => x.nftId !== n.nftId), n]
    emit()
  },
  dismiss(nftId?: string) {
    notices = nftId ? notices.filter((x) => x.nftId !== nftId) : []
    emit()
  },
  get: () => notices,
  subscribe(l: () => void) {
    listeners.add(l)
    return () => {
      listeners.delete(l)
    }
  },
}

export function useNftNotices() {
  return useSyncExternalStore(noticeStore.subscribe, noticeStore.get, noticeStore.get)
}
