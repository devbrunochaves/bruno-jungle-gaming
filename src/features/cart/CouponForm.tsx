import { useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import { toApiError } from '@/api/client'
import { useCartMutations } from './queries'

export function CouponForm({ appliedCode, disabled }: { appliedCode: string | null; disabled?: boolean }) {
  const { applyCoupon, removeCoupon } = useCartMutations()
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const inputId = useId()
  const errorId = `${inputId}-err`

  if (appliedCode) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-[4px] border border-border-soft bg-surface-dark px-4 py-3">
        <p className="text-[14px]">
          Cupom <strong className="text-accent" data-testid="applied-coupon">{appliedCode}</strong> aplicado
        </p>
        <Button variant="link" size="sm" onClick={() => removeCoupon.mutate()} disabled={removeCoupon.isPending}>
          Remover
        </Button>
      </div>
    )
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        if (!code.trim()) return setError('Digite um código promocional.')
        setError(null)
        applyCoupon.mutate(code.trim(), {
          onSuccess: () => setCode(''),
          onError: (err) => {
            const apiErr = toApiError(err)
            setError(apiErr.fieldErrors.code ?? apiErr.message)
          },
        })
      }}
    >
      <label htmlFor={inputId} className="text-[14px] font-bold max-md:sr-only">
        Código promocional
      </label>
      <div className="flex max-md:rounded-full max-md:border max-md:border-border max-md:p-1">
        <input
          id={inputId}
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="Digite o código promocional..."
          aria-invalid={!!error}
          aria-describedby={error ? errorId : undefined}
          disabled={disabled}
          autoComplete="off"
          className="h-10 min-w-0 flex-1 rounded-l-[2px] border border-r-0 border-primary bg-ink px-2 text-[13px] text-foreground outline-none placeholder:text-muted-foreground/80 focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive max-md:border-0 max-md:bg-transparent"
        />
        <button
          type="submit"
          disabled={disabled || applyCoupon.isPending}
          className="h-10 rounded-r-[2px] bg-primary px-5 text-[16px] font-bold text-ink hover:bg-accent disabled:opacity-50 max-md:rounded-full"
        >
          {applyCoupon.isPending ? '…' : 'Aplicar'}
        </button>
      </div>
      {error && (
        <p id={errorId} role="alert" className="text-[12px] text-destructive">
          {error}
        </p>
      )}
    </form>
  )
}
