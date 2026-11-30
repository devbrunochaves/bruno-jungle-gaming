import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { Skeleton } from '@/components/ui/skeleton'
import { IconArrowRight } from '@/components/icons'
import { SoonLink } from '@/components/layout/SoonLink'
import { nftListQueryOptions } from './queries'
import { cn } from '@/lib/utils'

const SLIDES = [
  { image: '/nfts/hero.webp', alt: 'Emerald Ape #042: primata de óculos redondos e jaqueta college verde' },
  { image: '/nfts/gorilla-hoodie.webp', alt: 'Sage Nomad #009: gorila de chapéu bucket e moletom lilás' },
  { image: '/nfts/orangutan-headphones.webp', alt: 'Golden Beat #207: orangotango com fones de ouvido verdes' },
]

function Dots({ count, active, onSelect, label }: { count: number; active: number; onSelect: (i: number) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-0.5">
      {Array.from({ length: count }, (_, i) => (
        <button
          key={i}
          type="button"
          onClick={() => onSelect(i)}
          aria-label={`Destaque ${i + 1} de ${count}`}
          aria-pressed={i === active}
          className="group grid size-6 place-items-center rounded-full"
        >
          <span className={cn('size-2.5 rounded-full transition-colors', i === active ? 'bg-primary' : 'bg-primary/40 group-hover:bg-primary/70')} />
        </button>
      ))}
    </div>
  )
}

export function Hero() {
  const [slide, setSlide] = useState(0)
  return (
    <section aria-labelledby="hero-title" className="relative mt-4 md:mt-8">
      {/* Desktop */}
      <div className="hidden items-center justify-between gap-10 md:flex">
        <div className="flex max-w-[600px] flex-col gap-6 pl-10">
          <p className="text-[14px] font-bold tracking-[0.1em]">Bem-vindo à Kurio</p>
          <h1 id="hero-title" className="text-[43px] leading-[70px] font-bold">
            SEJA DONO DO FUTURO
            <br />
            DA ARTE DIGITAL
          </h1>
          <p className="max-w-[557px] text-[14px] leading-6 text-muted-foreground">Descubra NFTs selecionados de criadores emergentes e consagrados. Colecione arte digital rara, apoie artistas e tenha uma parte da cultura da internet.</p>
          <Link to="/" hash="catalogo" className="mt-2 grid h-10 w-[140px] place-items-center rounded-[4px] bg-primary text-[16px] font-bold text-ink hover:bg-accent">
            EXPLORAR
          </Link>
          <div className="mt-4 self-end pr-10">
            <Dots count={SLIDES.length} active={slide} onSelect={setSlide} label="Destaques do hero" />
          </div>
        </div>
        <img
          src={SLIDES[slide].image}
          alt={SLIDES[slide].alt}
          width={450}
          height={450}
          fetchPriority="high"
          className="aspect-square w-[min(450px,42vw)] rounded-[20px] object-cover"
        />
      </div>

      {/* Mobile (frame Mobile / Início) */}
      <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-surface-dark to-card p-4 md:hidden">
        <div aria-hidden="true" className="absolute -bottom-24 -left-10 size-56 rounded-full bg-primary/10" />
        <div className="relative flex items-center gap-3">
          <div className="flex flex-1 flex-col gap-2">
            <p className="text-[11px] font-bold">Bem-vindo à Kurio</p>
            <h1 className="text-[17px] leading-7 font-bold">
              SEJA DONO DA CULTURA DIGITAL
            </h1>
            <p className="text-[11px] leading-4 text-muted-foreground">Descubra NFTs selecionados de criadores do mundo todo.</p>
            <Link to="/" hash="catalogo" className="mt-1 inline-flex items-center gap-1 text-[12px] font-bold text-accent">
              EXPLORAR <IconArrowRight width={16} height={16} />
            </Link>
          </div>
          <div className="relative w-[138px] shrink-0">
            <img src={SLIDES[slide].image} alt={SLIDES[slide].alt} width={138} height={138} className="aspect-square w-full rounded-[18px] object-cover" />
            <img src="/nfts/gorilla-hoodie.webp" alt="" width={58} height={58} className="absolute -bottom-2 -left-4 size-[58px] rounded-[12px] border-2 border-card object-cover" />
          </div>
        </div>
        <div className="relative mt-3 flex justify-center">
          <Dots count={SLIDES.length} active={slide} onSelect={setSlide} label="Destaques do hero (mobile)" />
        </div>
      </div>
    </section>
  )
}

export function FeaturedBanner() {
  const featured = useQuery(nftListQueryOptions({ tab: 'trending', sort: 'rating', page: 1, pageSize: 1 }))
  const nft = featured.data?.items[0]
  return (
    <section aria-labelledby="featured-title" className="flex flex-col bg-card">
      <div className="flex flex-col gap-2 px-5 pt-8 pb-4 text-center">
        <h2 id="featured-title" className="text-left text-[24px] leading-8 font-bold text-accent">
          NFT EM DESTAQUE
        </h2>
        <p className="text-[20px] font-bold">OFERTA LIMITADA</p>
      </div>
      {featured.isPending ? (
        <Skeleton className="aspect-[310/368] w-full rounded-t-[20px] rounded-b-none" />
      ) : nft ? (
        <Link to="/nft/$nftId" params={{ nftId: nft.id }} className="group block overflow-hidden rounded-t-[20px]" aria-label={`NFT em destaque: ${nft.name}`}>
          <img src={nft.image} alt={`Arte do NFT ${nft.name}`} width={310} height={368} loading="lazy" className="aspect-[310/368] w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]" />
        </Link>
      ) : (
        <p className="p-6 text-[14px] text-muted-foreground">Nenhum destaque disponível no momento.</p>
      )}
    </section>
  )
}

export function Promos() {
  const cards = [
    { title: 'Lançamentos gênesis\nde edição limitada', text: 'Colecione edições escassas diretamente dos criadores antes da revelação pública.', image: '/nfts/promo-genesis.webp', search: { tab: 'new' as const } },
    { title: 'Arte digital selecionada\ne muito mais', text: 'Explore novos artistas, coleções verificadas e obras digitais que definem a cultura.', image: '/nfts/promo-curated.webp', search: { tab: 'trending' as const } },
  ]
  return (
    <section aria-label="Coleções em destaque" className="mt-16 hidden gap-7 md:grid md:grid-cols-2">
      {cards.map((c) => (
        <article key={c.title} className="relative flex h-[250px] overflow-hidden bg-card">
          <img src={c.image} alt="" width={287} height={250} loading="lazy" className="h-full w-[49%] rounded-[20px] object-cover" />
          <svg aria-hidden="true" className="pointer-events-none absolute bottom-0 left-0 h-[180px] w-[120px] text-primary/70" viewBox="0 0 120 180" fill="none">
            <path d="M0 40C50 60 90 110 100 180" stroke="currentColor" strokeWidth="1.5" />
          </svg>
          <div className="flex flex-1 flex-col items-end justify-center gap-3 px-6 text-right">
            <h2 className="text-[18px] leading-6 font-bold whitespace-pre-line">{c.title}</h2>
            <p className="max-w-[263px] text-[14px] leading-6 text-muted-foreground">{c.text}</p>
            <Link to="/" search={c.search} hash="catalogo" className="inline-flex h-10 w-[140px] items-center justify-center gap-1 rounded-[4px] bg-primary text-[15px] font-bold text-ink hover:bg-accent">
              Explorar <IconArrowRight width={18} height={18} />
            </Link>
          </div>
        </article>
      ))}
    </section>
  )
}

const POSTS = [
  { date: '12 de setembro | Leitura de 6 min', title: 'Como funciona a propriedade de NFTs', text: 'Aprenda a colecionar, negociar e verificar ativos digitais.', image: '/nfts/blog-1.webp' },
  { date: '13 de setembro | Leitura de 2 min', title: '10 artistas digitais para acompanhar', text: 'Conheça criadores que moldam a cultura digital.', image: '/nfts/blog-2.webp' },
  { date: '15 de setembro | Leitura de 3 min', title: 'Raridade, atributos e procedência', text: 'Entenda raridade, procedência, direitos autorais e utilidade.', image: '/nfts/blog-3.webp' },
  { date: '15 de setembro | Leitura de 2 min', title: 'Como proteger sua carteira', text: 'Proteja sua carteira, seus ativos e sua identidade.', image: '/nfts/blog-4.webp' },
]

export function Blog() {
  return (
    <section aria-labelledby="blog-title" className="mt-24 flex flex-col gap-10">
      <header className="flex flex-col gap-3 text-center">
        <h2 id="blog-title" className="text-[28px] leading-[37px] font-bold md:text-[32px]">
          Diário da Cunhagem
        </h2>
        <p className="text-[14px] text-muted-foreground">Histórias, guias e insights para colecionadores sobre o universo da propriedade digital.</p>
      </header>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {POSTS.map((p) => (
          <article key={p.title} className="flex flex-col overflow-hidden rounded-[8px] bg-card">
            <img src={p.image} alt="" width={268} height={195} loading="lazy" className="aspect-[268/195] w-full object-cover" />
            <div className="flex flex-1 flex-col gap-2 p-4">
              <p className="text-[12px] leading-4 text-muted-foreground">{p.date}</p>
              <h3 className="text-[16px] leading-[21px] font-bold">{p.title}</h3>
              <p className="text-[12px] leading-4 text-muted-foreground">{p.text}</p>
              <SoonLink className="mt-1 text-[12px] font-bold text-accent">Ler mais →</SoonLink>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
