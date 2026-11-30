import { cn } from '@/lib/utils'

/** Seletor de quantidade inteira com limites; operável por teclado e leitor de tela. */
export function QuantityStepper({
  value,
  min = 1,
  max,
  onChange,
  label,
  disabled,
  className,
}: {
  value: number
  min?: number
  max: number
  onChange: (v: number) => void
  label: string
  disabled?: boolean
  className?: string
}) {
  const btn = 'grid size-10 place-items-center text-[18px] text-foreground transition-colors hover:bg-surface-dark disabled:cursor-not-allowed disabled:opacity-40'
  return (
    <div role="group" aria-label={label} className={cn('inline-flex h-10 items-center overflow-hidden rounded-md border border-border-soft bg-card', className)}>
      <button type="button" className={btn} onClick={() => onChange(value - 1)} disabled={disabled || value <= min} aria-label="Diminuir quantidade">
        −
      </button>
      <input
        type="number"
        inputMode="numeric"
        aria-label="Quantidade"
        className="h-full w-12 [appearance:textfield] bg-transparent text-center text-[15px] font-bold outline-none [&::-webkit-inner-spin-button]:appearance-none"
        value={value}
        min={min}
        max={max}
        disabled={disabled}
        onChange={(e) => {
          const n = Math.trunc(Number(e.target.value))
          if (Number.isFinite(n)) onChange(Math.min(Math.max(n, min), Math.max(max, min)))
        }}
      />
      <button type="button" className={btn} onClick={() => onChange(value + 1)} disabled={disabled || value >= max} aria-label="Aumentar quantidade">
        +
      </button>
    </div>
  )
}
