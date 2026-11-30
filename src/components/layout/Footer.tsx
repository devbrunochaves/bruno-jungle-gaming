import { useId, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { toast } from 'sonner'
import { SoonLink } from './SoonLink'
import { IconFacebook, IconInstagram, IconLinkedin, IconTwitter, IconYoutube } from '@/components/icons'

const FEATURES = [
  { letter: 'W', title: 'Segurança da carteira', text: 'Proteja sua carteira e colecione arte digital verificada com confiança.' },
  { letter: 'C', title: 'Criadores em destaque', text: 'Conheça artistas, estúdios e comunidades que moldam a cultura digital na rede.' },
  { letter: 'D', title: 'Alertas de lançamentos', text: 'Receba calendários de cunhagem, novidades de listas de acesso e análises do mercado.' },
]

function Newsletter() {
  const id = useId()
  const [email, setEmail] = useState('')
  return (
    <div className="flex flex-col gap-4 md:border-l md:border-primary md:pl-4">
      <h2 className="text-[18px] leading-4 font-bold">Antecipe-se ao próximo lançamento</h2>
      <form
        className="flex"
        onSubmit={(e) => {
          e.preventDefault()
          // Fora do escopo do desafio: não simula inscrição bem-sucedida.
          toast.info('A newsletter não está disponível nesta demonstração. Nenhum e-mail foi cadastrado.')
          setEmail('')
        }}
      >
        <label htmlFor={id} className="sr-only">
          Seu e-mail
        </label>
        <input
          id={id}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="digite seu e-mail..."
          className="h-10 min-w-0 flex-1 rounded-l-[4px] bg-surface-dark px-3 text-[14px] text-foreground outline-none placeholder:text-muted-foreground/80 focus-visible:ring-2 focus-visible:ring-ring"
        />
        <button type="submit" className="h-10 rounded-r-[4px] bg-primary px-4 text-[18px] font-bold text-ink hover:bg-accent">
          Enviar
        </button>
      </form>
      <p className="text-[13px] leading-[22px] text-muted-foreground">Receba lançamentos selecionados, histórias de criadores e novidades do mercado.</p>
    </div>
  )
}

const col = 'flex flex-col gap-2 text-[15px]'
const head = 'mb-1 text-[20px] font-bold text-foreground'
const linkCls = 'text-left text-foreground/90 hover:text-accent'

export function Footer() {
  return (
    <footer className="container-page mt-24 mb-20 md:mb-0">
      <section aria-label="Benefícios da Kurio" className="grid gap-8 bg-card px-6 py-8 md:grid-cols-4 md:gap-0 md:px-12">
        {FEATURES.map((f, i) => (
          <div key={f.letter} className={`flex flex-col gap-4 md:pr-6 ${i > 0 ? 'md:border-l md:border-primary md:pl-4' : ''}`}>
            <span aria-hidden="true" className="grid size-[74px] place-items-center rounded-full bg-primary text-[22px] font-bold text-ink">
              {f.letter}
            </span>
            <h2 className="text-[18px] font-bold">{f.title}</h2>
            <p className="text-[15px] leading-[22px] text-muted-foreground">{f.text}</p>
          </div>
        ))}
        <Newsletter />
      </section>

      <div className="grid gap-3 bg-surface-dark px-8 py-6 text-[15px] md:grid-cols-4 md:items-center">
        <span className="text-[16px] font-bold tracking-[0.08em]">KURIO</span>
        <span>Feito para colecionadores, criadores e cultura</span>
        <span>contato@email.com</span>
        <span>+55 11 4002 8922</span>
      </div>

      <div className="grid gap-8 bg-card px-8 py-8 sm:grid-cols-2 md:grid-cols-4">
        <nav aria-label="Meu perfil" className={col}>
          <h2 className={head}>Meu perfil</h2>
          <Link to="/account/profile" className={linkCls}>
            Meu perfil
          </Link>
          <Link to="/account/favorites" className={linkCls}>
            Minha coleção
          </Link>
          <SoonLink className={linkCls}>Atividade</SoonLink>
          <SoonLink className={linkCls}>Estúdio do criador</SoonLink>
          <Link to="/account/favorites" className={linkCls}>
            Lista de interesse
          </Link>
        </nav>
        <nav aria-label="Central de ajuda" className={col}>
          <h2 className={head}>Central de ajuda</h2>
          <SoonLink className={linkCls}>Central de ajuda</SoonLink>
          <SoonLink className={linkCls}>Como comprar NFTs</SoonLink>
          <SoonLink className={linkCls}>Carteira e segurança</SoonLink>
          <SoonLink className={linkCls}>Política do mercado</SoonLink>
          <SoonLink className={linkCls}>Denunciar item</SoonLink>
        </nav>
        <nav aria-label="Coleções" className={col}>
          <h2 className={head}>Coleções</h2>
          {['Arte digital', 'Fotografia', 'Música', 'Arte 3D', 'Utilidade'].map((c) => (
            <Link key={c} to="/" search={{ category: [c] }} hash="catalogo" className={linkCls}>
              {c}
            </Link>
          ))}
        </nav>
        <div className={col}>
          <h2 className={head}>Redes sociais</h2>
          <ul className="flex gap-2" aria-label="Redes sociais">
            {[
              ['Facebook', IconFacebook],
              ['Instagram', IconInstagram],
              ['Twitter', IconTwitter],
              ['LinkedIn', IconLinkedin],
              ['YouTube', IconYoutube],
            ].map(([label, Icon]) => {
              const I = Icon as typeof IconFacebook
              return (
                <li key={label as string}>
                  <SoonLink className="grid size-8 place-items-center rounded-[4px] border border-primary text-accent">
                    <I width={20} height={20} />
                    <span className="sr-only">{label as string}</span>
                  </SoonLink>
                </li>
              )
            })}
          </ul>
          <h2 className={`${head} mt-4`}>Carteiras compatíveis</h2>
          <p className="self-start rounded-[4px] border border-border bg-surface-dark px-2.5 py-1 text-[9px] font-bold tracking-[0.1em] text-accent">METAMASK • WALLETCONNECT • COINBASE</p>
        </div>
      </div>
      <p className="py-5 text-center text-[15px]">© 2026 Kurio. Propriedade digital para todos.</p>
    </footer>
  )
}
