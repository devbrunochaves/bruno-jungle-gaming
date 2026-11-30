import * as React from 'react'
import { ChevronDownIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Select nativo estilizado no padrão shadcn/ui.
 * Escolha deliberada: o <select> nativo tem melhor acessibilidade em mobile e
 * funciona com teclado/leitores de tela sem portal.
 */
function NativeSelect({ className, children, ...props }: React.ComponentProps<'select'>) {
  return (
    <div className="relative w-full">
      <select
        data-slot="native-select"
        className={cn(
          'h-10 w-full appearance-none rounded-[2px] border border-border bg-ink pr-10 pl-3 text-[14px] text-foreground outline-none transition-[border-color,box-shadow]',
          'focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-ring/40 aria-invalid:border-destructive disabled:opacity-50',
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDownIcon aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
    </div>
  )
}

export { NativeSelect }
