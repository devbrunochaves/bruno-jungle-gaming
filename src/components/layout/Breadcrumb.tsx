import { Link } from '@tanstack/react-router'
import { Fragment } from 'react'

export function Breadcrumb({ items }: { items: { label: string; to?: string }[] }) {
  return (
    <nav aria-label="Trilha de navegação" className="text-[16px] font-bold">
      <ol className="flex flex-wrap items-center gap-2 text-foreground">
        {items.map((item, i) => (
          <Fragment key={item.label}>
            {i > 0 && <li aria-hidden="true">/</li>}
            <li>
              {item.to && i < items.length - 1 ? (
                <Link to={item.to} className="hover:text-accent">
                  {item.label}
                </Link>
              ) : (
                <span aria-current={i === items.length - 1 ? 'page' : undefined} >
                  {item.label}
                </span>
              )}
            </li>
          </Fragment>
        ))}
      </ol>
    </nav>
  )
}
