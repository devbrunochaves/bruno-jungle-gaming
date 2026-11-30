import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { Order } from '@/contracts'
import { NETWORKS } from '@/contracts'
import { api } from '@/api/endpoints'
import { qk } from '@/app/queryKeys'
import { isApiError } from '@/api/client'
import { useSession } from '@/features/auth/session'
import { observeVersion } from '@/features/realtime/versions'
import { NotFound } from '@/components/layout/NotFound'
import { ErrorState } from '@/components/layout/ErrorState'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { formatEth, isZero } from '@/lib/money'
import { IconClose } from '@/components/icons'

export const Route = createFileRoute('/_auth/orders/$orderId')({
  head: () => ({ meta: [{ title: 'Confirmação de pedido — Kurio' }] }),
  component: OrderPage,
})

function OrderPage() {
  const { orderId } = Route.useParams()
  const { user } = useSession()
  const query = useQuery<Order>({
    queryKey: qk.order(user!.id, orderId),
    queryFn: async ({ signal }) => {
      const o = await api.orders.get(orderId, { signal })
      observeVersion('order', o.id, o.version)
      return o
    },
    enabled: !!user,
    refetchInterval: (q) => (q.state.data?.status === 'pending' ? 4000 : false),
  })

  if (query.isError && isApiError(query.error) && query.error.code === 'NOT_FOUND') {
    return <NotFound title="Pedido não encontrado" description="Este pedido não existe ou pertence a outra conta." />
  }
  if (query.isPending) {
    return (
      <div className="container-page mt-10 flex flex-col items-center gap-6" aria-busy="true">
        <Skeleton className="h-10 w-80" />
        <Skeleton className="h-[480px] w-full max-w-[720px] rounded-2xl" />
      </div>
    )
  }
  if (query.isError) return <ErrorState className="container-page mt-10" error={query.error} onRetry={() => query.refetch()} />

  const order = query.data
  if (order.status === 'pending') {
    return (
      <section className="container-page mt-16 flex flex-col items-center gap-4 text-center" aria-live="polite" data-testid="order-pending">
        <span aria-hidden="true" className="size-12 animate-spin rounded-full border-4 border-border-soft border-t-primary" />
        <h1 className="text-[24px] font-bold">Pedido aguardando confirmação</h1>
        <p className="max-w-md text-[14px] text-muted-foreground">A transação ainda está sendo processada. Esta página atualiza automaticamente.</p>
      </section>
    )
  }
  if (order.status === 'declined') {
    return (
      <section className="container-page mt-16 flex flex-col items-center gap-4 text-center" data-testid="order-declined">
        <h1 className="text-[24px] font-bold">Pagamento recusado</h1>
        <p className="max-w-md text-[14px] text-muted-foreground">{order.declineReason} Nenhum valor foi cobrado e seus itens continuam no carrinho.</p>
        <Button asChild>
          <Link to="/cart">Voltar ao carrinho</Link>
        </Button>
      </section>
    )
  }
  return <Receipt order={order} />
}

function ThankYouIcon() {
  return (
    <svg width="68" height="82" viewBox="0 0 68 82" fill="none" aria-hidden="true" className="text-accent">
      <path d="M4 34 34 56 64 34M4 34v42h60V34M4 34l10-8M64 34l-10-8" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
      <rect x="14" y="6" width="40" height="38" rx="2" fill="var(--surface-card)" stroke="currentColor" strokeWidth="2.5" />
      <path d="M28 6c0-4 12-4 12 0" stroke="currentColor" strokeWidth="2.5" />
      <text x="34" y="22" textAnchor="middle" fontSize="10" fontWeight="700" fill="currentColor" fontFamily="Roboto Mono, monospace">THANK</text>
      <text x="34" y="34" textAnchor="middle" fontSize="10" fontWeight="700" fill="currentColor" fontFamily="Roboto Mono, monospace">YOU</text>
    </svg>
  )
}

/** Recibo (frame Desktop / Confirmação de Pedido): reproduz o snapshot imutável do pedido. */
function Receipt({ order }: { order: Order }) {
  const navigate = useNavigate()
  const networkLabel = NETWORKS.find((n) => n.id === order.network)?.label ?? order.network
  const date = new Date(order.updatedAt).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
  const shortHash = order.transactionHash ? `${order.transactionHash.slice(0, 6)}…${order.transactionHash.slice(-4)}` : '—'
  const cell = 'flex flex-col gap-0.5 px-4 py-3 text-[14px] md:text-[15px]'
  return (
    <DialogPrimitive.Root open onOpenChange={(o) => !o && navigate({ to: '/' })}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink" />
        <DialogPrimitive.Content aria-describedby="receipt-desc" className="fixed inset-0 z-50 overflow-y-auto outline-none" data-testid="receipt">
          <div className="flex min-h-full items-center justify-center p-4 md:py-16">
            <div className="relative w-full max-w-[578px] bg-card">
              <DialogPrimitive.Close className="absolute top-4 right-4 grid size-8 place-items-center text-accent hover:bg-surface-dark" aria-label="Fechar e voltar ao mercado">
                <IconClose width={20} height={20} />
              </DialogPrimitive.Close>
              <header className="flex flex-col items-center gap-3 px-6 pt-6 pb-5 text-center">
                <ThankYouIcon />
                <DialogPrimitive.Title className="text-[17px] font-bold text-muted-foreground">Seus NFTs agora estão na sua carteira</DialogPrimitive.Title>
              </header>
              <dl className="grid grid-cols-2 border-y border-primary md:grid-cols-4 md:divide-x md:divide-primary">
                <div className={cell}>
                  <dt className="font-bold text-accent">ID da transação</dt>
                  <dd title={order.transactionHash ?? undefined} data-testid="tx-hash">
                    {shortHash}
                  </dd>
                </div>
                <div className={cell}>
                  <dt>Data</dt>
                  <dd>{date}</dd>
                </div>
                <div className={cell}>
                  <dt>Total</dt>
                  <dd data-testid="receipt-total">{formatEth(order.total)}</dd>
                </div>
                <div className={cell}>
                  <dt className="font-bold text-accent">Carteira</dt>
                  <dd>{order.wallet.label}</dd>
                </div>
              </dl>
              <div className="flex flex-col gap-4 px-6 py-6 md:px-11">
                <h2 className="text-[16px] font-bold">Detalhes da transação</h2>
                <table className="w-full text-[14px]">
                  <caption className="sr-only">Itens comprados</caption>
                  <thead>
                    <tr className="border-b border-border-soft text-left text-[16px]">
                      <th scope="col" className="pb-2 font-bold">NFTs</th>
                      <th scope="col" className="pb-2 text-center font-bold">Edições</th>
                      <th scope="col" className="pb-2 text-right font-bold">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.lines.map((l) => (
                      <tr key={l.itemId} data-testid="receipt-line">
                        <td className="py-2">
                          <div className="flex items-center gap-3">
                            <img src={l.image} alt="" width={70} height={70} className="size-[70px] rounded-[6px] object-cover" />
                            <div className="flex flex-col">
                              <span className="text-[16px] font-bold">{l.name}</span>
                              <span className="text-muted-foreground">ID do token: {l.tokenId}</span>
                              <span className="text-[12px] text-muted-foreground">Edição {l.editionLabel}</span>
                            </div>
                          </div>
                        </td>
                        <td className="py-2 text-center text-muted-foreground">(x {l.quantity})</td>
                        <td className="py-2 text-right text-[18px] font-bold text-accent">{formatEth(l.lineTotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <dl className="ml-auto flex w-full max-w-[330px] flex-col gap-2 text-[16px]">
                  <div className="flex justify-between">
                    <dt>Subtotal</dt>
                    <dd>{formatEth(order.subtotal)}</dd>
                  </div>
                  {!isZero(order.discount) && (
                    <div className="flex justify-between">
                      <dt>Desconto {order.coupon ? `(${order.coupon.code})` : ''}</dt>
                      <dd>(-) {formatEth(order.discount)}</dd>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <dt>Taxa de rede</dt>
                    <dd className="text-[18px]">{formatEth(order.networkFee)}</dd>
                  </div>
                  <div className="flex justify-between font-bold">
                    <dt>Total</dt>
                    <dd className="text-[18px] text-accent">{formatEth(order.total)}</dd>
                  </div>
                </dl>
                <p id="receipt-desc" className="border-t border-border-soft pt-4 text-center text-[14px] leading-[22px] text-muted-foreground">
                  Transação confirmada na {networkLabel}. A propriedade foi transferida para sua carteira conectada ({order.wallet.address.slice(0, 6)}…{order.wallet.address.slice(-4)}) e registrada na rede.
                </p>
                <div className="flex flex-col items-center gap-3">
                  <Button size="lg" className="px-4 text-[18px]" onClick={() => toast.info('Referência de transação simulada: não existe no explorador de blocos.')}>
                    Ver no Etherscan
                  </Button>
                  <span className="text-[12px] text-muted-foreground">Link de exploração simulado · Pedido {order.id}</span>
                  <Link to="/" className="text-[14px] text-accent hover:underline">
                    Continuar explorando
                  </Link>
                </div>
              </div>
              <div aria-hidden="true" className="h-2.5 bg-primary" />
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
