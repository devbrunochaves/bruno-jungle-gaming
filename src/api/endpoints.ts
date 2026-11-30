import type {
  AddCartItemRequest,
  AuthResponse,
  Cart,
  CatalogFacets,
  ChangePasswordRequest,
  CreateOrderRequest,
  FavoritesResponse,
  LoginRequest,
  Network,
  Nft,
  NftListParams,
  NftSummary,
  Order,
  Paginated,
  Quote,
  RegisterRequest,
  Session,
  UpdateProfileRequest,
  User,
  Wallet,
  WalletInput,
  WalletProvider,
  WalletRole,
  WalletsResponse,
} from '@/contracts'
import { IDEMPOTENCY_HEADER } from '@/contracts'
import { request } from './client'

type Opts = { signal?: AbortSignal }

function listParams(p: NftListParams) {
  const params = new URLSearchParams()
  if (p.q) params.set('q', p.q)
  if (p.tab && p.tab !== 'all') params.set('tab', p.tab)
  p.categories?.forEach((c) => params.append('category', c))
  p.networks?.forEach((n) => params.append('network', n))
  p.collections?.forEach((c) => params.append('collection', c))
  p.editions?.forEach((e) => params.append('edition', e))
  if (p.minPrice) params.set('minPrice', p.minPrice)
  if (p.maxPrice) params.set('maxPrice', p.maxPrice)
  if (p.onlyAvailable) params.set('onlyAvailable', 'true')
  if (p.sort) params.set('sort', p.sort)
  params.set('page', String(p.page ?? 1))
  params.set('pageSize', String(p.pageSize ?? 9))
  return params
}

export const api = {
  auth: {
    login: (body: LoginRequest) => request<AuthResponse>({ method: 'POST', url: '/auth/login', data: body }),
    register: (body: RegisterRequest) => request<AuthResponse>({ method: 'POST', url: '/auth/register', data: body }),
    session: ({ signal }: Opts = {}) => request<Session>({ url: '/auth/session', signal }),
    logout: () => request<void>({ method: 'POST', url: '/auth/logout' }),
  },
  nfts: {
    list: (p: NftListParams, { signal }: Opts = {}) => request<Paginated<NftSummary>>({ url: '/nfts', params: listParams(p), signal }),
    detail: (id: string, { signal }: Opts = {}) => request<Nft>({ url: `/nfts/${encodeURIComponent(id)}`, signal }),
    facets: ({ signal }: Opts = {}) => request<CatalogFacets>({ url: '/nfts/facets', signal }),
  },
  favorites: {
    list: ({ signal }: Opts = {}) => request<FavoritesResponse>({ url: '/favorites', signal }),
    add: (nftId: string) => request<FavoritesResponse>({ method: 'PUT', url: `/favorites/${encodeURIComponent(nftId)}` }),
    remove: (nftId: string) => request<FavoritesResponse>({ method: 'DELETE', url: `/favorites/${encodeURIComponent(nftId)}` }),
  },
  cart: {
    get: ({ signal }: Opts = {}) => request<Cart>({ url: '/cart', signal }),
    addItem: (body: AddCartItemRequest) => request<Cart>({ method: 'POST', url: '/cart/items', data: body }),
    updateItem: (itemId: string, quantity: number) => request<Cart>({ method: 'PATCH', url: `/cart/items/${itemId}`, data: { quantity } }),
    removeItem: (itemId: string) => request<Cart>({ method: 'DELETE', url: `/cart/items/${itemId}` }),
    applyCoupon: (code: string) => request<Cart>({ method: 'PUT', url: '/cart/coupon', data: { code } }),
    removeCoupon: () => request<Cart>({ method: 'DELETE', url: '/cart/coupon' }),
    merge: (guestCartId: string) => request<Cart>({ method: 'POST', url: '/cart/merge', data: { guestCartId } }),
    quote: (network: Network, stage: 'cart' | 'checkout', { signal }: Opts = {}) => request<Quote>({ url: '/cart/quote', params: { network, stage }, signal }),
  },
  orders: {
    create: (body: CreateOrderRequest, idempotencyKey: string) =>
      request<Order>({
        method: 'POST',
        url: '/orders',
        data: body,
        headers: { [IDEMPOTENCY_HEADER]: idempotencyKey },
        timeout: Number(import.meta.env.VITE_ORDER_TIMEOUT_MS || 6000),
      }),
    get: (id: string, { signal }: Opts = {}) => request<Order>({ url: `/orders/${encodeURIComponent(id)}`, signal }),
    list: (status?: Order['status'], { signal }: Opts = {}) => request<Order[]>({ url: '/orders', params: status ? { status } : {}, signal }),
  },
  me: {
    get: ({ signal }: Opts = {}) => request<User>({ url: '/me', signal }),
    update: (body: UpdateProfileRequest) => request<User>({ method: 'PATCH', url: '/me', data: body }),
    avatar: (dataUrl: string | null) => request<User>({ method: 'PUT', url: '/me/avatar', data: { dataUrl } }),
    password: (body: ChangePasswordRequest) => request<void>({ method: 'POST', url: '/me/password', data: body }),
  },
  wallets: {
    get: ({ signal }: Opts = {}) => request<WalletsResponse>({ url: '/wallets', signal }),
    save: (role: WalletRole, body: WalletInput) => request<Wallet>({ method: 'PUT', url: `/wallets/${role}`, data: body }),
    connect: (role: WalletRole, network: Network, provider?: WalletProvider) => request<Wallet>({ method: 'POST', url: `/wallets/${role}/connect`, data: { network, provider } }),
    disconnect: (role: WalletRole) => request<Wallet>({ method: 'POST', url: `/wallets/${role}/disconnect` }),
  },
}
