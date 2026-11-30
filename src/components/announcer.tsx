import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'

/**
 * Região aria-live global: feedback acessível para mutations e alterações em
 * tempo real (leitores de tela anunciam sem mover o foco).
 */
const AnnouncerContext = createContext<(message: string) => void>(() => {})

export function AnnouncerProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState('')
  const announce = useCallback((text: string) => {
    // Limpa antes para que mensagens repetidas sejam anunciadas novamente.
    setMessage('')
    requestAnimationFrame(() => setMessage(text))
  }, [])
  return (
    <AnnouncerContext.Provider value={announce}>
      {children}
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only" data-testid="live-region">
        {message}
      </div>
    </AnnouncerContext.Provider>
  )
}

export const useAnnouncer = () => useContext(AnnouncerContext)
