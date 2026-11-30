import { toast } from 'sonner'
import { cn } from '@/lib/utils'

/**
 * Link para área fora do escopo do desafio (atividade, suporte, editorial…).
 * Não navega nem simula sucesso: informa que a seção não está disponível.
 */
export function SoonLink({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <button
      type="button"
      aria-disabled="true"
      onClick={() => toast.info(`"${typeof children === 'string' ? children : 'Esta seção'}" não está disponível nesta demonstração.`)}
      className={cn('cursor-not-allowed text-left text-muted-foreground/80 hover:text-muted-foreground', className)}
    >
      {children}
      <span className="sr-only"> (indisponível nesta demonstração)</span>
    </button>
  )
}
