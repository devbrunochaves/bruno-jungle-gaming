import { Link } from '@tanstack/react-router'
import { cn } from '@/lib/utils'

export function Logo({ className }: { className?: string }) {
  return (
    <Link to="/" className={cn('inline-flex items-center gap-2 rounded-md text-foreground', className)} aria-label="Kurio — página inicial">
      <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
        <rect width="28" height="28" rx="7" fill="var(--primary-color)" />
        <path d="M9 7v14M9 14l8-7M12 11.5 18 21" stroke="var(--ink)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </svg>
      <span className="text-[18px] font-bold tracking-[0.18em]">KURIO</span>
    </Link>
  )
}
