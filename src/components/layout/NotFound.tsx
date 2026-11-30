import { Link } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'

export function NotFound({ title = 'Página não encontrada', description = 'O endereço que você acessou não existe ou foi movido.' }: { title?: string; description?: string }) {
  return (
    <section className="container-page flex flex-col items-center gap-4 py-24 text-center" aria-labelledby="nf-title">
      <p className="text-[12px] font-bold tracking-[0.2em] text-accent uppercase">Erro 404</p>
      <h1 id="nf-title" className="text-[32px] font-bold leading-tight md:text-[43px]">{title}</h1>
      <p className="max-w-md text-[14px] leading-6 text-muted-foreground">{description}</p>
      <Button asChild>
        <Link to="/">Voltar ao mercado</Link>
      </Button>
    </section>
  )
}
