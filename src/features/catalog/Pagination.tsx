import { Link } from '@tanstack/react-router'
import { IconArrowLeft, IconArrowRight } from '@/components/icons'
import { cn } from '@/lib/utils'

function pagesToShow(current: number, total: number): (number | '…')[] {
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1)
  const set = new Set([1, total, current, current - 1, current + 1].filter((p) => p >= 1 && p <= total))
  const sorted = [...set].sort((a, b) => a - b)
  const out: (number | '…')[] = []
  sorted.forEach((p, i) => {
    if (i && p - sorted[i - 1] > 1) out.push('…')
    out.push(p)
  })
  return out
}

const box = 'grid size-[35px] place-items-center rounded-[4px] border text-[18px] transition-colors'

export function Pagination({ page, totalPages }: { page: number; totalPages: number }) {
  if (totalPages <= 1) return null
  return (
    <nav aria-label="Paginação do catálogo" className="flex items-center gap-2.5">
      {page > 1 && (
        <Link to="/" search={(prev) => ({ ...prev, page: page - 1 })} hash="catalogo" className={cn(box, 'border-border-soft text-foreground hover:border-primary')} aria-label="Página anterior">
          <IconArrowLeft width={18} height={18} />
        </Link>
      )}
      {pagesToShow(page, totalPages).map((p, i) =>
        p === '…' ? (
          <span key={`e${i}`} aria-hidden="true" className="px-1 text-muted-foreground">
            …
          </span>
        ) : (
          <Link
            key={p}
            to="/"
            search={(prev) => ({ ...prev, page: p === 1 ? undefined : p })}
            hash="catalogo"
            aria-label={`Página ${p}`}
            aria-current={p === page ? 'page' : undefined}
            className={cn(box, p === page ? 'border-primary bg-primary font-bold text-ink' : 'border-border-soft text-foreground hover:border-primary')}
          >
            {p}
          </Link>
        ),
      )}
      {page < totalPages && (
        <Link to="/" search={(prev) => ({ ...prev, page: page + 1 })} hash="catalogo" className={cn(box, 'border-border-soft text-foreground hover:border-primary')} aria-label="Próxima página">
          <IconArrowRight width={18} height={18} />
        </Link>
      )}
    </nav>
  )
}
