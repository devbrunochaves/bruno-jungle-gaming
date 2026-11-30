import { useNftNotices, noticeStore } from '@/features/realtime/notices'
import { Button } from '@/components/ui/button'

/** Informa alterações de preço/disponibilidade recebidas em tempo real. */
export function ChangeNotices() {
  const notices = useNftNotices()
  if (!notices.length) return null
  return (
    <div role="alert" className="flex flex-col gap-2 rounded-xl border border-accent/60 bg-accent/10 p-4" data-testid="change-notice">
      <p className="text-[14px] font-bold">Atualizamos seu carrinho</p>
      <ul className="flex list-disc flex-col gap-1 pl-5 text-[14px] text-muted-foreground">
        {notices.map((n) => (
          <li key={n.nftId}>
            {n.changes.includes('price') ? 'O preço' : 'A disponibilidade'} de <strong className="text-foreground">{n.name}</strong> mudou. Os valores abaixo já refletem a alteração.
          </li>
        ))}
      </ul>
      <Button variant="link" size="sm" className="self-start" onClick={() => noticeStore.dismiss()}>
        Entendi
      </Button>
    </div>
  )
}
