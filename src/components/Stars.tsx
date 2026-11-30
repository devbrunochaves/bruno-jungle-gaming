import { IconStar } from './icons'

export function Stars({ rating, className }: { rating: number; className?: string }) {
  const full = Math.round(rating)
  return (
    <span className={className} role="img" aria-label={`Nota ${rating.toLocaleString('pt-BR')} de 5`}>
      <span className="flex items-center gap-0.5 text-accent" aria-hidden="true">
        {Array.from({ length: 5 }, (_, i) => (
          <IconStar key={i} width={16} height={16} filled={i < full} className={i < full ? '' : 'text-border-soft'} />
        ))}
      </span>
    </span>
  )
}
