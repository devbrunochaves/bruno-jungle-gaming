import { useRealtime } from '@/features/realtime/RealtimeProvider'
import { useSession } from '@/features/auth/session'

/** Indica perda da conexão em tempo real (não depende apenas de cor). */
export function ConnectionBanner() {
  const { state, lastResult } = useRealtime()
  const { status } = useSession()
  return (
    <>
      <span className="sr-only" data-testid="realtime-state" data-state={state} data-last-result={lastResult ?? ''} data-session={status} />
      {state === 'disconnected' && (
        <div role="status" className="container-page mt-3">
          <p className="flex items-center gap-2 rounded-md border border-border-soft bg-surface-dark px-4 py-2 text-[13px] text-muted-foreground">
            <span aria-hidden="true" className="size-2 rounded-full bg-destructive" />
            Conexão em tempo real interrompida. Tentando reconectar… Preços e pedidos serão sincronizados ao voltar.
          </p>
        </div>
      )}
    </>
  )
}
