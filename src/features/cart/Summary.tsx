import type { Quote } from '@/contracts'
import { formatEth, isZero } from '@/lib/money'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

/** Linhas do resumo (frame Carrinho de NFTs): subtotal, desconto, taxa de rede e total. */
export function SummaryRows({ quote, isPending, className }: { quote?: Quote; isPending: boolean; className?: string }) {
  const row = 'flex items-center justify-between gap-4 text-[16px]'
  if (isPending || !quote) {
    return (
      <dl className={cn('flex flex-col gap-3', className)} aria-busy="true" data-testid="summary-skeleton">
        {['Subtotal', 'Desconto do lançamento', 'Taxa de rede', 'Total'].map((l) => (
          <div key={l} className={row}>
            <dt>{l}</dt>
            <dd>
              <Skeleton className="h-5 w-24" />
            </dd>
          </div>
        ))}
      </dl>
    )
  }
  return (
    <dl className={cn('flex flex-col gap-3', className)} data-testid="summary">
      <div className={row}>
        <dt>Subtotal</dt>
        <dd className="text-[18px]" data-testid="summary-subtotal">
          {formatEth(quote.subtotal)}
        </dd>
      </div>
      <div className={row}>
        <dt>
          Desconto do lançamento
          {quote.coupon && <span className="block text-[12px] text-accent">{quote.coupon.code} · {quote.coupon.description}</span>}
        </dt>
        <dd data-testid="summary-discount">{isZero(quote.discount) ? '(-) 0.00' : `(-) ${formatEth(quote.discount)}`}</dd>
      </div>
      <div className={cn(row, 'items-start')}>
        <dt>Taxa de rede</dt>
        <dd className="flex flex-col items-end gap-1">
          <span className="text-[18px]" data-testid="summary-fee">
            {formatEth(quote.networkFee)}
          </span>
          <span className="text-[12px] text-accent">Taxa estimada</span>
        </dd>
      </div>
      <div className={cn(row, 'mt-4 text-[18px] font-bold')}>
        <dt>Total</dt>
        <dd className="text-accent" data-testid="summary-total">
          {formatEth(quote.total)}
        </dd>
      </div>
    </dl>
  )
}
