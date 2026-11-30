import type { Nft, Order, User, Wallet } from '@/contracts'
import { buildCatalog, FIXTURE_USERS } from './fixtures'
import { presetFor, type MockConfig, type ScenarioId } from './config'

/**
 * "Banco" do mock: estado único e consistente entre catálogo, favoritos,
 * carrinho, perfil, carteiras e pedidos. Persistido em localStorage para
 * sobreviver a refresh; `reset()` restaura integralmente um cenário conhecido.
 */

export interface DbUser {
  id: string
  username: string
  displayName: string
  email: string
  passwordHash: string
  salt: string
  ensName: string | null
  walletNickname: string | null
  avatarUrl: string | null
}

export interface DbSession {
  token: string
  userId: string
  expiresAt: number
}

export interface DbCartItem {
  id: string
  nftId: string
  editionId: string
  quantity: number
}

export interface DbCart {
  id: string
  ownerType: 'guest' | 'user'
  ownerId: string
  items: DbCartItem[]
  couponCode: string | null
  version: number
  updatedAt: string
}

export interface DbOrder extends Order {
  userId: string
  idempotencyKey: string
  /** Reservas de estoque feitas na criação (devolvidas em caso de recusa). */
  reservations: { nftId: string; editionId: string; quantity: number; itemId: string }[]
}

export interface IdempotencyRecord {
  key: string
  userId: string
  bodyHash: string
  orderId: string
}

export interface DbState {
  schema: 2
  nfts: Nft[]
  users: DbUser[]
  sessions: DbSession[]
  carts: DbCart[]
  favorites: Record<string, string[]>
  orders: DbOrder[]
  idempotency: IdempotencyRecord[]
  wallets: Record<string, { primary: Wallet | null; secondary: Wallet | null }>
  config: MockConfig
  /** Contador de ocorrências das regras de falha (índice → vezes aplicada). */
  faultHits: Record<number, number>
  /** Flags de "uma vez por pedido/checkout" dos cenários. */
  flags: Record<string, boolean>
}

const STORAGE_KEY = 'kurio:mock-db'

export async function hashPassword(password: string, salt: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${salt}:${password}`)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

export function toPublicUser(u: DbUser): User {
  return {
    id: u.id,
    username: u.username,
    displayName: u.displayName,
    email: u.email,
    ensName: u.ensName,
    walletNickname: u.walletNickname,
    avatarUrl: u.avatarUrl,
  }
}

async function seed(scenario: ScenarioId): Promise<DbState> {
  const users: DbUser[] = await Promise.all(
    FIXTURE_USERS.map(async (u) => {
      const salt = `salt-${u.id}`
      return {
        id: u.id,
        username: u.username,
        displayName: u.displayName,
        email: u.email,
        salt,
        passwordHash: await hashPassword(u.password, salt),
        ensName: u.ensName,
        walletNickname: u.walletNickname,
        avatarUrl: null,
      }
    }),
  )
  const now = new Date('2026-11-28T12:00:00Z').toISOString()
  const config = presetFor(scenario)
  return {
    schema: 2,
    nfts: scenario === 'empty' ? [] : buildCatalog(),
    users,
    sessions: [],
    carts: [],
    favorites: { usr_nova: ['nft-002', 'nft-005'] },
    orders: [],
    idempotency: [],
    wallets: {
      usr_nova: {
        primary: {
          role: 'primary',
          displayName: 'Nova Sato',
          nickname: 'Nova Principal',
          network: 'ethereum',
          profileName: 'nova.kurio',
          address: '0x7A42c0ffee0000000000000000000000000019E8',
          secondaryRef: null,
          provider: 'metamask',
          referralCode: 'KURIO-NOVA',
          email: 'nova@kurio.test',
          ensName: 'nova.kurio',
          connected: false,
          version: 1,
          updatedAt: now,
        },
        secondary: {
          role: 'secondary',
          displayName: 'Nova Reserva',
          nickname: 'Reserva',
          network: 'polygon',
          profileName: 'nova.kurio',
          address: '0xA91F0a5e0000000000000000000000000000E82C',
          secondaryRef: null,
          provider: 'walletconnect',
          referralCode: 'KURIO-NOVA',
          email: 'nova@kurio.test',
          ensName: 'nova.kurio',
          connected: false,
          version: 1,
          updatedAt: now,
        },
      },
      usr_rafa: { primary: null, secondary: null },
    },
    config,
    faultHits: {},
    flags: {},
  }
}

let state: DbState | null = null

export function db(): DbState {
  if (!state) throw new Error('Mock DB não inicializado')
  return state
}

export function persist() {
  if (!state) return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Quota excedida (ex.: avatar grande) — mantém em memória.
  }
}

export async function initDb(requestedScenario?: ScenarioId | null): Promise<DbState> {
  if (requestedScenario) {
    state = await seed(requestedScenario)
    persist()
    return state
  }
  const raw = localStorage.getItem(STORAGE_KEY)
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as DbState
      if (parsed.schema === 2) {
        state = parsed
        return state
      }
    } catch {
      /* estado corrompido: recria */
    }
  }
  state = await seed('default')
  persist()
  return state
}

/** Restaura integralmente um cenário conhecido. */
export async function resetDb(scenario: ScenarioId = 'default'): Promise<DbState> {
  state = await seed(scenario)
  persist()
  return state
}

export function setConfig(patch: Partial<MockConfig>) {
  const s = db()
  s.config = { ...s.config, ...patch }
  s.faultHits = {}
  persist()
}
