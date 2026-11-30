import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Carrossel horizontal com scroll-snap e indicadores (frames Detalhe/Carrinho).
 * Rolagem nativa (toque, trackpad, teclado) + pontos clicáveis por página.
 */
export function CardCarousel({ children, label, itemCount, className }: { children: ReactNode; label: string; itemCount: number; className?: string }) {
  const ref = useRef<HTMLUListElement>(null)
  const [page, setPage] = useState(0)
  const [pages, setPages] = useState(1)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      setPages(Math.max(1, Math.round(el.scrollWidth / el.clientWidth)))
      setPage(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)))
    }
    measure()
    el.addEventListener('scroll', measure, { passive: true })
    window.addEventListener('resize', measure)
    return () => {
      el.removeEventListener('scroll', measure)
      window.removeEventListener('resize', measure)
    }
  }, [itemCount])

  return (
    <div className={cn('flex flex-col gap-6', className)}>
      <ul
        ref={ref}
        aria-label={label}
        tabIndex={0}
        className="-mx-1 grid snap-x snap-mandatory auto-cols-[calc(50%-8px)] grid-flow-col gap-4 overflow-x-auto px-1 pb-2 [scrollbar-width:none] sm:auto-cols-[calc(33.333%-11px)] lg:auto-cols-[calc(20%-21px)] lg:gap-[26px] [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </ul>
      {pages > 1 && (
        <div className="flex justify-center gap-0.5" role="group" aria-label={`Páginas de ${label}`}>
          {Array.from({ length: pages }, (_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Página ${i + 1} de ${pages}`}
              aria-pressed={i === page}
              onClick={() => ref.current?.scrollTo({ left: i * ref.current.clientWidth, behavior: 'smooth' })}
              className="group grid size-6 place-items-center rounded-full"
            >
              <span className={cn('size-3 rounded-full border border-primary transition-colors', i === page ? 'bg-primary' : 'bg-transparent group-hover:bg-primary/40')} />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
