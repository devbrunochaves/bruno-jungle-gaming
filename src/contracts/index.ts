/**
 * Contratos REST e de eventos compartilhados entre a camada de transporte (Axios),
 * o estado (TanStack Query), a interface e os mocks (MSW).
 *
 * Regras:
 * - Valores em ETH trafegam SEMPRE como string decimal (ex.: "1.19"). Nunca `number`.
 * - Quantidades são inteiras.
 * - Recursos mutáveis carregam `version` (inteiro crescente) para reconciliar REST e Socket.IO.
 */

export type EthAmount = string
export type ISODate = string

/* ------------------------------------------------------------------ Errors */

export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHENTICATED'
  | 'SESSION_EXPIRED'
  | 'INVALID_CREDENTIALS'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'EMAIL_TAKEN'
  | 'USERNAME_TAKEN'
  | 'AVAILABILITY_CONFLICT'
  | 'EDITION_UNAVAILABLE'
  | 'QUOTE_STALE'
  | 'COUPON_INVALID'
  | 'COUPON_EXPIRED'
  | 'IDEMPOTENCY_CONFLICT'
  | 'WALLET_REJECTED'
  | 'WALLET_NOT_CONNECTED'
  | 'SERVICE_UNAVAILABLE'
  | 'INTERNAL_ERROR'
  | 'NETWORK_ERROR'
  | 'TIMEOUT'

export interface ApiErrorBody {
  error: {
    code: ApiErrorCode
    message: string
    /** Erros por campo (chave = nome do campo no formulário). */
    fieldErrors?: Record<string, string>
    /** Dados extras, ex.: nova cotação em QUOTE_STALE. */
    details?: unknown
  }
}

export interface Paginated<T> {
  items: T[]
  page: number
  pageSize: number
  total: number
  totalPages: number
}

/* ------------------------------------------------------------- Session/Account */

export interface User {
  id: string
  username: string
  displayName: string
  email: string
  ensName: string | null
  walletNickname: string | null
  avatarUrl: string | null
}

export interface Session {
  user: User
  expiresAt: ISODate
}

export interface AuthResponse {
  token: string
  session: Session
}

export interface LoginRequest {
  email: string
  password: string
}

export interface RegisterRequest {
  username: string
  email: string
  password: string
}

export interface UpdateProfileRequest {
  displayName: string
  username: string
  email: string
  ensName: string | null
  walletNickname: string | null
}

export interface UpdateAvatarRequest {
  /** data URL (image/png|jpeg|webp), máx. 1 MB. `null` remove o avatar. */
  dataUrl: string | null
}

export interface ChangePasswordRequest {
  currentPassword: string
  newPassword: string
}

/* ------------------------------------------------------------------- NFTs */

export type EditionKind = 'unique' | 'limited-10' | 'limited-50' | 'open'

export interface Edition {
  id: string
  kind: EditionKind
  /** Rótulo exibido no layout: "1/1", "1/10", "1/50", "ABERTA". */
  label: string
  price: EthAmount
  /** Unidades ainda disponíveis para compra. */
  available: number
  /** Limite por pedido (quantidade máxima no carrinho por edição). */
  maxPerOrder: number
}

export type NftCategory = 'new' | 'trending'

export interface NftSummary {
  id: string
  tokenId: string
  name: string
  /** Coleção do criador (ex.: "Kurio Apes"). */
  collection: string
  /** Categoria do mercado — o filtro "Coleções" do layout (ex.: "Arte digital"). */
  category: string
  network: Network
  image: string
  /** Menor preço entre as edições disponíveis. */
  price: EthAmount
  /** Preço anterior (riscado no layout), quando houver promoção. */
  compareAtPrice: EthAmount | null
  categories: NftCategory[]
  rating: number
  available: number
  listedAt: ISODate
  version: number
}

export interface Nft extends NftSummary {
  images: string[]
  creator: string
  description: string
  about: string
  attributes: string[]
  reviewsCount: number
  contract: string
  royalty: string
  editions: Edition[]
}

export type NftSort = 'recent' | 'price-asc' | 'price-desc' | 'name' | 'rating'
export type NftTab = 'all' | NftCategory

export interface NftListParams {
  q?: string
  tab?: NftTab
  categories?: string[]
  networks?: Network[]
  collections?: string[]
  editions?: EditionKind[]
  minPrice?: string
  maxPrice?: string
  onlyAvailable?: boolean
  sort?: NftSort
  page?: number
  pageSize?: number
}

export interface CatalogFacets {
  categories: { name: string; count: number }[]
  networks: { id: Network; label: string; count: number }[]
  collections: { name: string; count: number }[]
  editions: { kind: EditionKind; label: string; count: number }[]
  priceRange: { min: EthAmount; max: EthAmount }
}

/* -------------------------------------------------------------- Favorites */

export interface FavoritesResponse {
  nftIds: string[]
}

/* ------------------------------------------------------------------- Cart */

export interface CartItem {
  id: string
  nftId: string
  editionId: string
  quantity: number
  name: string
  tokenId: string
  image: string
  editionLabel: string
  /** Preço unitário ATUAL da edição. */
  unitPrice: EthAmount
  lineTotal: EthAmount
  /** Disponibilidade atual da edição. */
  available: number
  maxPerOrder: number
}

export interface Cart {
  id: string
  owner: 'guest' | 'user'
  items: CartItem[]
  couponCode: string | null
  version: number
  updatedAt: ISODate
}

export interface AddCartItemRequest {
  nftId: string
  editionId: string
  quantity: number
}

export interface UpdateCartItemRequest {
  quantity: number
}

export interface ApplyCouponRequest {
  code: string
}

export interface MergeCartRequest {
  guestCartId: string
}

/* ------------------------------------------------------------------ Quote */

export type Network = 'ethereum' | 'polygon' | 'solana'

export type QuoteIssueType = 'PRICE_CHANGED' | 'INSUFFICIENT_AVAILABILITY' | 'SOLD_OUT' | 'COUPON_EXPIRED'

export interface QuoteIssue {
  type: QuoteIssueType
  itemId?: string
  nftId?: string
  message: string
}

export interface QuoteLine {
  itemId: string
  nftId: string
  editionId: string
  name: string
  tokenId: string
  image: string
  editionLabel: string
  quantity: number
  unitPrice: EthAmount
  lineTotal: EthAmount
}

export interface Quote {
  id: string
  /** Hash determinístico de linhas, preços, cupom, rede e taxas. Muda se qualquer valor mudar. */
  fingerprint: string
  cartVersion: number
  network: Network
  lines: QuoteLine[]
  coupon: { code: string; description: string } | null
  subtotal: EthAmount
  discount: EthAmount
  networkFee: EthAmount
  total: EthAmount
  issues: QuoteIssue[]
  /** true quando o pedido pode ser criado com esta cotação. */
  purchasable: boolean
  createdAt: ISODate
  expiresAt: ISODate
}

/* ----------------------------------------------------------------- Orders */

export type OrderStatus = 'pending' | 'confirmed' | 'declined'

/** Dados do colecionador informados no pagamento (snapshot no pedido). */
export interface Buyer {
  displayName: string
  username: string
  email: string
  note: string | null
}

export interface CreateOrderRequest {
  quoteFingerprint: string
  network: Network
  walletRole: WalletRole
  /** App usado para conectar/assinar (MetaMask, WalletConnect, Coinbase). */
  provider: WalletProvider
  buyer: Buyer
}

export interface Order {
  id: string
  status: OrderStatus
  version: number
  createdAt: ISODate
  updatedAt: ISODate
  /** Snapshot imutável dos itens e valores no momento da criação. */
  lines: QuoteLine[]
  coupon: { code: string; description: string } | null
  subtotal: EthAmount
  discount: EthAmount
  networkFee: EthAmount
  total: EthAmount
  network: Network
  wallet: { role: WalletRole; provider: WalletProvider; label: string; address: string }
  buyer: Buyer
  transactionHash: string | null
  explorerUrl: string | null
  declineReason: string | null
}

/* ---------------------------------------------------------------- Wallets */

export type WalletRole = 'primary' | 'secondary'
export type WalletProvider = 'metamask' | 'walletconnect' | 'coinbase'

export interface Wallet {
  role: WalletRole
  displayName: string
  nickname: string
  network: Network
  profileName: string
  address: string
  secondaryRef: string | null
  provider: WalletProvider
  referralCode: string
  email: string
  ensName: string
  connected: boolean
  version: number
  updatedAt: ISODate
}

export type WalletInput = Omit<Wallet, 'role' | 'connected' | 'version' | 'updatedAt'>

export interface WalletsResponse {
  primary: Wallet | null
  secondary: Wallet | null
}

export interface ConnectWalletRequest {
  network: Network
  provider?: WalletProvider
}

/* --------------------------------------------------------------- Realtime */

export interface RealtimeEventBase<TType extends string, TResource extends string, TData> {
  /** Identidade estável do evento (deduplicação). */
  id: string
  type: TType
  resource: { type: TResource; id: string }
  /** Versão do recurso APÓS o evento. */
  version: number
  occurredAt: ISODate
  /** Dono do recurso (eventos privados). `null` = público. */
  userId: string | null
  data: TData
}

export type NftUpdatedEvent = RealtimeEventBase<
  'nft.updated',
  'nft',
  {
    price: EthAmount
    available: number
    editions: Pick<Edition, 'id' | 'price' | 'available'>[]
    changes: ('price' | 'availability')[]
  }
>

export type OrderUpdatedEvent = RealtimeEventBase<'order.updated', 'order', { order: Order }>

export type RealtimeEvent = NftUpdatedEvent | OrderUpdatedEvent

export const REALTIME_EVENTS = ['nft.updated', 'order.updated'] as const

/* -------------------------------------------------------------- Constants */

export const NETWORKS: { id: Network; label: string }[] = [
  { id: 'ethereum', label: 'Ethereum' },
  { id: 'polygon', label: 'Polygon' },
  { id: 'solana', label: 'Solana' },
]

export const WALLET_PROVIDERS: { id: WalletProvider; label: string }[] = [
  { id: 'metamask', label: 'MetaMask' },
  { id: 'walletconnect', label: 'WalletConnect' },
  { id: 'coinbase', label: 'Coinbase Wallet' },
]

export const IDEMPOTENCY_HEADER = 'Idempotency-Key'
export const GUEST_CART_HEADER = 'X-Guest-Cart-Id'

/** Origem do Socket.IO simulado (interceptado pelo MSW; não existe na rede). */
export const MOCK_SOCKET_URL = 'https://realtime.kurio.test'
