import { useState } from 'react'
import { toast } from 'sonner'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'
import { Label } from '@/components/ui/label'
import { SCENARIOS, type ScenarioId } from '@/mocks/config'

async function call(path: string, body?: unknown) {
  const res = await fetch(`/api/__mock${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}) })
  return res.json()
}

/**
 * Painel de controle da simulação (demonstração/avaliação).
 * Não altera a UI diretamente: aciona o "servidor" simulado (MSW), que responde
 * via REST e emite eventos pelo Socket.IO como um backend real faria.
 */
export function MockPanel() {
  const [scenario, setScenario] = useState<ScenarioId>('default')
  const [busy, setBusy] = useState(false)

  const run = async (label: string, fn: () => Promise<unknown>, reload = false) => {
    setBusy(true)
    try {
      await fn()
      toast.success(label)
      if (reload) window.location.reload()
    } catch {
      toast.error('Falha ao acionar o mock.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet>
      <SheetTrigger asChild>
        <button
          type="button"
          data-testid="mock-panel-trigger"
          className="fixed bottom-4 left-4 z-40 rounded-full border border-border-soft bg-surface-dark px-4 py-2 text-[12px] max-md:top-[76px] max-md:right-3 max-md:bottom-auto max-md:left-auto max-md:px-3 max-md:py-1 max-md:text-[10px] font-bold tracking-[0.1em] text-muted-foreground uppercase shadow-lg hover:text-foreground"
        >
          Mocks
        </button>
      </SheetTrigger>
      <SheetContent side="left" aria-describedby="mock-desc">
        <SheetHeader>
          <SheetTitle>Simulação (MSW)</SheetTitle>
          <SheetDescription id="mock-desc">Cenários determinísticos, reset dos dados e eventos do servidor simulado.</SheetDescription>
        </SheetHeader>

        <div className="flex flex-col gap-2">
          <Label htmlFor="mock-scenario">Cenário</Label>
          <NativeSelect id="mock-scenario" value={scenario} onChange={(e) => setScenario(e.target.value as ScenarioId)}>
            {SCENARIOS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </NativeSelect>
          <p className="text-[12px] leading-5 text-muted-foreground">{SCENARIOS.find((s) => s.id === scenario)?.description}</p>
          <div className="grid grid-cols-2 gap-2">
            <Button size="sm" disabled={busy} onClick={() => run('Cenário aplicado (dados preservados).', () => call('/scenario', { scenario }))}>
              Aplicar
            </Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => run('Dados restaurados.', () => call('/reset', { scenario }), true)}>
              Reset + aplicar
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t border-border pt-4">
          <p className="text-[12px] font-bold tracking-[0.1em] text-muted-foreground uppercase">Eventos do servidor</p>
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => run('Preço do 1º item do carrinho alterado.', () => call('/cart-items/bump-price'))}>
            Alterar preço (item do carrinho)
          </Button>
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => run('Socket desconectado por 5 s.', () => call('/socket/drop', { downtimeMs: 5000 }))}>
            Derrubar conexão (5 s)
          </Button>
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => run('Último evento reenviado.', () => call('/socket/replay'))}>
            Reenviar último evento
          </Button>
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => run('Evento antigo enviado.', () => call('/socket/stale'))}>
            Enviar evento antigo
          </Button>
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => run('Sessões expiradas.', () => call('/sessions/expire'))}>
            Expirar sessão
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
