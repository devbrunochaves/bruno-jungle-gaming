import { useId, useState, type ReactNode } from 'react'
import type { FieldError, UseFormRegisterReturn } from 'react-hook-form'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { IconHide } from '@/components/icons'
import { cn } from '@/lib/utils'

interface FieldProps {
  label: string
  registration: UseFormRegisterReturn
  error?: FieldError | { message?: string }
  type?: string
  required?: boolean
  placeholder?: string
  autoComplete?: string
  hint?: string
  suffix?: ReactNode
  className?: string
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode']
  disabled?: boolean
  /** Esconde o label visualmente (continua acessível), como nos frames de Login/Cadastro. */
  hideLabel?: boolean
  /** Prefixo fixo à esquerda (ex.: ".eth" do campo Nome ENS no layout). */
  prefix?: string
}

/** Campo com label, dica e mensagem de erro associados (aria-describedby / aria-invalid). */
export function Field({ label, registration, error, type = 'text', required, placeholder, autoComplete, hint, suffix, className, inputMode, disabled, hideLabel, prefix }: FieldProps) {
  const id = useId()
  const errorId = `${id}-error`
  const hintId = `${id}-hint`
  const [reveal, setReveal] = useState(false)
  const isPassword = type === 'password'
  const describedBy = [hint ? hintId : null, error?.message ? errorId : null].filter(Boolean).join(' ') || undefined
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <div className={cn('flex items-center gap-0.5', hideLabel && 'sr-only')}>
        <Label htmlFor={id}>{label}</Label>
        {required && (
          <span aria-hidden="true" className="text-[18px] leading-none text-accent">
            *
          </span>
        )}
      </div>
      <div className={cn('relative', prefix && 'flex gap-2.5')}>
        {prefix && (
          <span aria-hidden="true" className="flex h-10 w-[78px] shrink-0 items-center justify-between rounded-[2px] border border-border px-3 text-[16px]">
            {prefix} <span className="text-[12px]">▾</span>
          </span>
        )}
        <Input
          id={id}
          type={isPassword && reveal ? 'text' : type}
          placeholder={placeholder}
          autoComplete={autoComplete}
          aria-invalid={!!error?.message}
          aria-describedby={describedBy}
          aria-required={required}
          inputMode={inputMode}
          disabled={disabled}
          className={cn((isPassword || suffix) && 'pr-14')}
          {...registration}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setReveal((v) => !v)}
            className="absolute top-1/2 right-2 grid size-9 -translate-y-1/2 place-items-center rounded text-muted-foreground hover:text-foreground"
            aria-label={reveal ? 'Ocultar senha' : 'Mostrar senha'}
            aria-pressed={reveal}
          >
            <IconHide open={reveal} />
          </button>
        )}
        {suffix && !isPassword && <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-[14px] text-muted-foreground">{suffix}</span>}
      </div>
      {hint && (
        <p id={hintId} className="text-[12px] text-muted-foreground">
          {hint}
        </p>
      )}
      {error?.message && (
        <p id={errorId} className="text-[12px] text-destructive">
          {error.message}
        </p>
      )}
    </div>
  )
}

export function FormError({ message }: { message?: string | null }) {
  if (!message) return null
  return (
    <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-[14px] text-destructive">
      {message}
    </p>
  )
}
