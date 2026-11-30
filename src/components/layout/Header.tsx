import { useId, useState } from 'react'
import { Link, useNavigate, useRouterState } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { SoonLink } from './SoonLink'
import { IconCart, IconHeart, IconHome, IconLogin, IconScan, IconSearch, IconUser } from '@/components/icons'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { useSession } from '@/features/auth/session'
import { cartQueryOptions } from '@/features/cart/queries'
import { cn } from '@/lib/utils'

function useCartCount() {
  const { cartScope, status } = useSession()
  const { data } = useQuery({ ...cartQueryOptions(cartScope), enabled: status !== 'loading' })
  return data?.items.reduce((acc, i) => acc + i.quantity, 0) ?? 0
}

function CartLink({ className, iconClassName }: { className?: string; iconClassName?: string }) {
  const count = useCartCount()
  return (
    <Link
      to="/cart"
      className={cn('relative inline-flex size-10 items-center justify-center rounded-md text-foreground hover:text-accent', className)}
      aria-label={count ? `Carrinho, ${count} ${count === 1 ? 'item' : 'itens'}` : 'Carrinho vazio'}
    >
      <IconCart width={26} height={26} className={iconClassName} />
      {count > 0 && (
        <span aria-hidden="true" data-testid="cart-count" className="absolute top-0.5 right-0 grid min-w-[18px] place-items-center rounded-full bg-primary px-1 text-[10px] leading-[18px] font-bold text-ink">
          {count}
        </span>
      )}
    </Link>
  )
}

export function SearchDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const navigate = useNavigate()
  const [value, setValue] = useState('')
  const id = useId()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="top-24 translate-y-0 sm:max-w-xl">
        <DialogTitle>Buscar NFTs</DialogTitle>
        <DialogDescription>Pesquise por nome, coleção, categoria ou criador.</DialogDescription>
        <form
          role="search"
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            onOpenChange(false)
            navigate({ to: '/', search: (prev) => ({ ...prev, q: value.trim() || undefined, page: undefined }), hash: 'catalogo' })
          }}
        >
          <label htmlFor={id} className="sr-only">
            Termo de busca
          </label>
          <input
            id={id}
            type="search"
            autoFocus
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Ex.: Emerald Ape, Kurio Apes…"
            className="h-11 flex-1 rounded-[2px] border border-border bg-ink px-3 text-[14px] text-foreground outline-none placeholder:text-muted-foreground/80 focus-visible:border-accent"
          />
          <Button type="submit" className="h-11">
            Buscar
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}

const navLink = 'relative flex h-full items-center px-1 text-[16px] text-foreground transition-colors hover:text-accent'
const activeLink = 'font-bold text-accent after:absolute after:inset-x-0 after:-bottom-px after:h-[3px] after:rounded-full after:bg-accent'

export function Header() {
  const { user, status } = useSession()
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const [searchOpen, setSearchOpen] = useState(false)
  const inMarket = pathname.startsWith('/nft') || pathname.startsWith('/cart') || pathname.startsWith('/checkout') || pathname.startsWith('/orders')
  const atHome = pathname === '/' || pathname === '/login' || pathname === '/register'

  return (
    <header className="container-page">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-primary focus:px-3 focus:py-2 focus:text-ink">
        Pular para o conteúdo
      </a>
      <div className="relative flex h-[68px] items-center border-b border-primary/70">
        <Link to="/" className="text-[16px] font-bold tracking-[0.08em] text-foreground" aria-label="Kurio — página inicial">
          KURIO
        </Link>
        <nav aria-label="Principal" className="absolute top-0 left-1/2 hidden h-full -translate-x-1/2 items-stretch gap-10 md:flex">
          <Link to="/" className={cn(navLink, atHome && activeLink)} aria-current={atHome ? 'page' : undefined}>
            Início
          </Link>
          <Link to="/" hash="catalogo" className={cn(navLink, inMarket && activeLink)} aria-current={inMarket ? 'page' : undefined}>
            Mercado
          </Link>
          <SoonLink className={cn(navLink, 'text-foreground')}>Criadores</SoonLink>
          <SoonLink className={cn(navLink, 'text-foreground')}>Aprenda</SoonLink>
        </nav>
        <div className="ml-auto flex items-center gap-2 md:gap-4">
          <button type="button" onClick={() => setSearchOpen(true)} className="grid size-10 place-items-center rounded-md text-foreground hover:text-accent" aria-label="Buscar NFTs">
            <IconSearch width={26} height={26} />
          </button>
          <CartLink />
          {status === 'authenticated' && user ? (
            <Link to="/account/profile" className="hidden h-[35px] items-center gap-2 rounded-[4px] border border-primary px-3 text-[15px] font-bold text-accent hover:bg-primary/10 md:inline-flex" aria-label={`Minha conta (${user.displayName})`}>
              {user.avatarUrl ? <img src={user.avatarUrl} alt="" className="size-6 rounded-full object-cover" /> : <IconUser width={20} height={20} />}
              <span className="max-w-[120px] truncate">{user.displayName}</span>
            </Link>
          ) : (
            <Link
              to="/login"
              search={{ redirect: pathname === '/' ? undefined : pathname, reason: undefined }}
              className="hidden h-[35px] items-center gap-1 rounded-[4px] bg-primary px-2.5 text-[18px] font-bold text-ink hover:bg-accent md:inline-flex"
            >
              <IconLogin width={22} height={22} /> Entrar
            </Link>
          )}
        </div>
      </div>
      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
    </header>
  )
}

/** Navegação inferior no mobile (frame "Mobile / Início"). */
export function MobileTabBar() {
  const { status } = useSession()
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const count = useCartCount()
  // Telas com barra de ação própria no mobile (detalhe, carrinho, pagamento, recibo) escondem a tab bar.
  if (['/nft', '/cart', '/checkout', '/orders'].some((p) => pathname.startsWith(p))) return null
  const item = 'flex flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[10px] text-muted-foreground aria-[current=page]:text-accent'
  return (
    <nav aria-label="Navegação inferior" className="fixed inset-x-0 bottom-0 z-40 rounded-t-[28px] border-t border-border bg-card pb-[env(safe-area-inset-bottom)] md:hidden">
      <div className="relative flex h-16 items-center">
        <Link to="/" className={item} aria-current={pathname === '/' ? 'page' : undefined}>
          <IconHome width={22} height={22} />
          Início
        </Link>
        <Link to={status === 'authenticated' ? '/account/favorites' : '/login'} className={item} aria-current={pathname === '/account/favorites' ? 'page' : undefined}>
          <IconHeart width={22} height={22} filled />
          Favoritos
        </Link>
        <span className="flex flex-1 justify-center">
          <SoonLink className="-mt-10 grid size-16 place-items-center rounded-full border-4 border-ink bg-primary text-ink">
            <IconScan width={26} height={26} />
            <span className="sr-only">Escanear NFT</span>
          </SoonLink>
        </span>
        <Link to="/cart" className={item} aria-current={pathname === '/cart' ? 'page' : undefined} aria-label={`Carrinho${count ? `, ${count} itens` : ''}`}>
          <IconCart width={22} height={22} />
          Carrinho
        </Link>
        <Link
          to={status === 'authenticated' ? '/account/profile' : '/login'}
          className={item}
          aria-current={pathname.startsWith('/account/profile') || pathname.startsWith('/account/wallets') || pathname === '/login' ? 'page' : undefined}
        >
          <IconUser width={22} height={22} />
          {status === 'authenticated' ? 'Perfil' : 'Entrar'}
        </Link>
      </div>
    </nav>
  )
}
