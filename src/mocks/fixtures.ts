import type { Edition, EditionKind, Network, Nft } from '@/contracts'
import Big from 'big.js'

/**
 * Fixtures determinísticas do catálogo.
 * 36 NFTs (4 páginas de 9), 5 coleções, 4 tipos de edição, promoções e itens esgotados
 * para exercitar busca, filtros combinados, ordenação e paginação.
 */

/** As 4 artes do arquivo Figma (o layout repete os mesmos personagens). */
export const ARTWORKS = ['/nfts/ape-glasses.webp', '/nfts/gorilla-hoodie.webp', '/nfts/gorilla-turtleneck.webp', '/nfts/orangutan-headphones.webp'] as const
export const ARTWORK_COUNT = ARTWORKS.length
export const artworkUrl = (n: number) => ARTWORKS[(((n - 1) % ARTWORK_COUNT) + ARTWORK_COUNT) % ARTWORK_COUNT]

/** Categorias do filtro "Coleções" e redes, como no layout. */
export const CATEGORIES = ['Arte digital', 'Fotografia', 'Música', 'Arte 3D', 'Colecionáveis', 'Generativa', 'Jogos', 'Assinaturas', 'Utilidade'] as const
const NETWORK_CYCLE: Network[] = ['ethereum', 'ethereum', 'polygon', 'ethereum', 'solana', 'polygon']
/** Arte de cada NFT do layout (ordem do grid no Figma). */
const FIGMA_ART = [1, 2, 3, 2, 2, 3, 4, 4, 4]

const FIGMA_NFTS: [string, string, string | null][] = [
  // [nome, preço base, preço anterior]
  ['Emerald Ape #042', '1.19', null],
  ['Sage Nomad #009', '1.69', null],
  ['Neon Vessel #552', '1.99', '2.29'],
  ['Cosmic Bloom #118', '1.29', null],
  ['Violet Nomad #314', '1.39', null],
  ['Ivory Baron #088', '1.79', null],
  ['Golden Beat #207', '0.99', null],
  ['Amber Oracle #231', '2.49', null],
  ['Golden Signal #160', '0.39', null],
]

const ADJECTIVES = ['Crimson', 'Obsidian', 'Copper', 'Velvet', 'Lunar', 'Rustic', 'Saffron', 'Midnight', 'Ember', 'Jade', 'Sienna', 'Onyx', 'Topaz', 'Cobalt', 'Hazel', 'Coral', 'Bronze', 'Ochre', 'Pearl', 'Umber', 'Sable', 'Mocha', 'Cinder', 'Auric', 'Garnet', 'Tawny', 'Dune']
const NOUNS = ['Ape', 'Nomad', 'Vessel', 'Bloom', 'Baron', 'Beat', 'Signal', 'Oracle', 'Monk', 'Pilot', 'Drifter', 'Sage', 'Rebel', 'Scholar', 'Ronin', 'Muse', 'Warden', 'Echo', 'Herald', 'Mystic', 'Rider', 'Wanderer', 'Seer', 'Crafter', 'Duke', 'Ghost', 'Knight']

export const COLLECTIONS = ['Kurio Apes', 'Kurio Nomads', 'Neon Vessels', 'Golden Frequencies', 'Cosmic Garden'] as const
const CREATORS = ['Nova Sato', 'Ilya Moreau', 'Kai Ferreira', 'Lumi Okafor', 'Theo Barros']
const ATTRIBUTES = [['Óculos', 'Esmeralda', 'Raro'], ['Capuz', 'Sálvia', 'Incomum'], ['Neon', 'Cromo', 'Épico'], ['Flores', 'Cósmico', 'Raro'], ['Coroa', 'Marfim', 'Lendário'], ['Fones', 'Dourado', 'Comum']]

const EDITION_LABEL: Record<EditionKind, string> = { unique: '1/1', 'limited-10': '1/10', 'limited-50': '1/50', open: 'ABERTA' }

function editionsFor(index: number, base: string): Edition[] {
  const b = new Big(base)
  const id = (kind: EditionKind) => `nft-${String(index + 1).padStart(3, '0')}-${kind}`
  // Disponibilidade variada e determinística
  const uniqueAvailable = index % 4 === 1 ? 0 : 1
  const limited10Available = index % 7 === 3 ? 0 : 2 + (index % 8)
  const limited50Available = index % 11 === 5 ? 0 : 12 + ((index * 7) % 38)
  return [
    { id: id('unique'), kind: 'unique', label: EDITION_LABEL.unique, price: b.times(4).toFixed(2), available: uniqueAvailable, maxPerOrder: 1 },
    { id: id('limited-10'), kind: 'limited-10', label: EDITION_LABEL['limited-10'], price: b.times(1.5).toFixed(2), available: limited10Available, maxPerOrder: 3 },
    { id: id('limited-50'), kind: 'limited-50', label: EDITION_LABEL['limited-50'], price: b.toFixed(2), available: limited50Available, maxPerOrder: 10 },
    { id: id('open'), kind: 'open', label: EDITION_LABEL.open, price: b.toFixed(2), available: index % 9 === 8 ? 0 : 999, maxPerOrder: 20 },
  ]
}

/** Preço exibido = menor preço entre edições com estoque; disponibilidade = soma. */
export function deriveSummaryFields(editions: Edition[]): { price: string; available: number } {
  const inStock = editions.filter((e) => e.available > 0)
  const pool = inStock.length ? inStock : editions
  const price = pool.reduce((min, e) => (new Big(e.price).lt(min) ? e.price : min), pool[0].price)
  return { price, available: inStock.reduce((acc, e) => acc + e.available, 0) }
}

export function buildCatalog(): Nft[] {
  const nfts: Nft[] = []
  const baseDate = Date.UTC(2026, 10, 28, 12, 0, 0)
  for (let i = 0; i < 36; i++) {
    const figma = FIGMA_NFTS[i]
    const name = figma ? figma[0] : `${ADJECTIVES[i % ADJECTIVES.length]} ${NOUNS[(i * 5) % NOUNS.length]} #${String(100 + ((i * 37) % 900)).padStart(3, '0')}`
    const basePrice = figma ? figma[1] : new Big(0.25).plus(new Big((i * 13) % 31).div(10)).toFixed(2)
    const compareAt = figma ? figma[2] : i % 10 === 4 ? new Big(basePrice).times(1.2).toFixed(2) : null
    const collection = i === 0 ? 'Kurio Apes' : COLLECTIONS[i % COLLECTIONS.length]
    const creator = CREATORS[i % CREATORS.length]
    // Coleção limitada e todas as edições esgotadas para o NFT #12 (cenário de indisponibilidade)
    let editions = editionsFor(i, basePrice)
    if (i === 11) editions = editions.map((e) => ({ ...e, available: 0 }))
    const { price, available } = deriveSummaryFields(editions)
    const tokenNumber = name.split('#')[1] ?? String(i + 1)
    const art = FIGMA_ART[i] ?? (i % ARTWORK_COUNT) + 1
    nfts.push({
      id: `nft-${String(i + 1).padStart(3, '0')}`,
      tokenId: `#${tokenNumber.padStart(4, '0')}`,
      name,
      collection,
      category: i < 9 ? 'Arte digital' : CATEGORIES[(i * 4) % CATEGORIES.length],
      network: i < 9 ? 'ethereum' : NETWORK_CYCLE[i % NETWORK_CYCLE.length],
      image: artworkUrl(art),
      images: [artworkUrl(art), artworkUrl(art + 1), artworkUrl(art + 2), artworkUrl(art + 3)],
      price,
      compareAtPrice: compareAt,
      categories: [...(i % 3 === 0 ? (['new'] as const) : []), ...(i % 4 === 1 || i < 3 ? (['trending'] as const) : [])],
      rating: [5, 4.5, 4, 4.5, 5, 3.5][i % 6],
      reviewsCount: i === 0 ? 19 : 4 + ((i * 11) % 40),
      available,
      listedAt: new Date(baseDate - i * 5 * 3600_000).toISOString(),
      version: 1,
      creator,
      description: `Um colecionável digital finalizado à mão da coleção ${collection}, verificado na Ethereum, com arte desbloqueável e acesso para colecionadores.`,
      about: `${name} é uma obra digital finalizada à mão da coleção ${collection}. Cada atributo fica armazenado nos metadados do token e verificado na Ethereum. A obra explora identidade, movimento e luz em um mundo digital sem fronteiras.\n\nA propriedade inclui a arte em alta resolução, lançamentos exclusivos para colecionadores e um registro permanente de procedência registrada na rede. ${creator} recebe 5% de direitos autorais nas vendas secundárias, apoiando novos trabalhos e lançamentos da comunidade.`,
      attributes: ATTRIBUTES[i % ATTRIBUTES.length],
      contract: `0x7A${(42 + i).toString(16).toUpperCase().padStart(2, '0')}...19E8`,
      royalty: '5%',
      editions,
    })
  }
  return nfts
}

export interface FixtureUser {
  id: string
  username: string
  displayName: string
  email: string
  password: string
  ensName: string | null
  walletNickname: string | null
}

/** Credenciais fictícias (documentadas no README). */
export const FIXTURE_USERS: FixtureUser[] = [
  { id: 'usr_nova', username: 'nova', displayName: 'Nova Sato', email: 'nova@kurio.test', password: 'Kurio@2026', ensName: 'nova.kurio', walletNickname: 'Nova Principal' },
  { id: 'usr_rafa', username: 'rafa', displayName: 'Rafa Lima', email: 'rafa@kurio.test', password: 'Kurio@2026', ensName: null, walletNickname: null },
]

export interface CouponDef {
  code: string
  description: string
  type: 'percent' | 'fixed'
  value: string
  expiresAt: string
}

export const COUPONS: CouponDef[] = [
  { code: 'KURIO10', description: '10% de desconto no lançamento', type: 'percent', value: '10', expiresAt: '2099-12-31T23:59:59Z' },
  { code: 'GENESIS', description: '0.1 ETH de desconto', type: 'fixed', value: '0.1', expiresAt: '2099-12-31T23:59:59Z' },
  { code: 'BLACKFRIDAY', description: 'Black Friday 2025', type: 'percent', value: '25', expiresAt: '2025-11-30T23:59:59Z' },
]

export const NETWORK_FEES = { ethereum: '0.016', polygon: '0.002', solana: '0.001' } as const
