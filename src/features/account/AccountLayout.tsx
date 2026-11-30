import type { ReactNode } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { useSession } from '@/features/auth/session'
import { SoonLink } from '@/components/layout/SoonLink'
import { IconActivity, IconCart, IconDanger, IconDownload, IconHeart, IconLocation, IconLogout, IconUser } from '@/components/icons'

const item =
  'relative flex w-full items-center gap-3 py-3 pr-4 pl-4 text-[16px] text-accent/90 transition-colors hover:bg-surface-dark/50 data-[status=active]:font-medium data-[status=active]:before:absolute data-[status=active]:before:inset-y-0 data-[status=active]:before:left-0 data-[status=active]:before:w-[6px] data-[status=active]:before:bg-primary'

/** Layout das telas de conta (frames Perfil do Colecionador e Carteiras). */
export function AccountLayout({ children, title, actions }: { children: ReactNode; title: string; actions?: ReactNode }) {
  const { signOut } = useSession()
  const navigate = useNavigate()
  return (
    <div className="container-page mt-8 grid items-start gap-7 lg:grid-cols-[310px_1fr]">
      <aside className="bg-card pt-5" aria-label="Minha conta">
        <h2 className="px-2.5 pb-2 text-[20px] font-bold">Meu perfil</h2>
        <nav aria-label="Seções da conta" className="flex flex-col">
          <Link to="/account/profile" className={item}>
            <IconUser /> Dados do perfil
          </Link>
          <Link to="/account/wallets" className={item}>
            <IconLocation /> Carteiras
          </Link>
          <SoonLink className={item}>
            <span className="flex items-center gap-3">
              <IconCart /> Atividade
            </span>
          </SoonLink>
          <Link to="/account/favorites" className={item}>
            <IconHeart /> Lista de interesse
          </Link>
          <SoonLink className={item}>
            <span className="flex items-center gap-3">
              <IconActivity /> Ofertas
            </span>
          </SoonLink>
          <SoonLink className={item}>
            <span className="flex items-center gap-3">
              <IconDownload /> Arquivos baixados
            </span>
          </SoonLink>
          <SoonLink className={item}>
            <span className="flex items-center gap-3">
              <IconDanger /> Suporte
            </span>
          </SoonLink>
          <button
            type="button"
            className={`${item} mt-1 border-t border-border-soft py-4 font-bold`}
            onClick={async () => {
              await signOut()
              navigate({ to: '/' })
            }}
          >
            <IconLogout /> Sair
          </button>
        </nav>
      </aside>
      <section className="flex min-w-0 flex-col gap-6" aria-labelledby="account-title">
        <div className="flex items-start justify-between gap-4">
          <h1 id="account-title" className="text-[18px] font-bold">
            {title}
          </h1>
          {actions}
        </div>
        {children}
      </section>
    </div>
  )
}
