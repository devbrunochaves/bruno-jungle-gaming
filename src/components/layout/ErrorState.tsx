import { Button } from '@/components/ui/button'
import { IconDanger } from '@/components/icons'
import { isApiError } from '@/api/client'
import { cn } from '@/lib/utils'

export function ErrorState({ error, onRetry, className, title = 'Não foi possível carregar' }: { error: unknown; onRetry?: () => void; className?: string; title?: string }) {
  const message = isApiError(error) ? error.message : 'Ocorreu um erro inesperado.'
  return (
    <div role="alert" className={cn('flex flex-col items-center gap-3 rounded-xl border border-border-soft bg-card px-6 py-10 text-center', className)}>
      <IconDanger className="size-8 text-destructive" />
      <h2 className="text-[16px] font-bold">{title}</h2>
      <p className="max-w-sm text-[14px] leading-[22px] text-muted-foreground">{message}</p>
      {onRetry && (
        <Button variant="outline" onClick={onRetry}>
          Tentar novamente
        </Button>
      )}
    </div>
  )
}
