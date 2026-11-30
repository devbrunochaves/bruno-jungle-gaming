import { HttpResponse } from 'msw'
import type { ConnectWalletRequest, Network, Wallet, WalletInput, WalletRole, WalletsResponse } from '@/contracts'
import { db, persist } from '../db'
import { apiError, readJson, requireUser, validationError } from '../http'
import { route } from './route'

const ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const NETWORKS: Network[] = ['ethereum', 'polygon', 'solana']
const PROVIDERS = ['metamask', 'walletconnect', 'coinbase']

function validate(input: Partial<WalletInput>): Record<string, string> {
  const e: Record<string, string> = {}
  const req = (k: keyof WalletInput, label: string) => {
    if (!String(input[k] ?? '').trim()) e[k] = `${label} é obrigatório.`
  }
  req('displayName', 'Nome de exibição')
  req('nickname', 'Apelido da carteira')
  req('profileName', 'Nome do perfil')
  req('referralCode', 'Código de indicação')
  req('ensName', 'Nome ENS')
  if (!input.network || !NETWORKS.includes(input.network)) e.network = 'Selecione uma rede.'
  if (!input.provider || !PROVIDERS.includes(input.provider)) e.provider = 'Selecione uma carteira.'
  if (!ADDRESS_RE.test(input.address ?? '')) e.address = 'Endereço inválido: use 0x seguido de 40 caracteres hexadecimais.'
  if (!EMAIL_RE.test(input.email ?? '')) e.email = 'Informe um e-mail válido.'
  if (input.secondaryRef && !ADDRESS_RE.test(input.secondaryRef) && !/^[a-z0-9-]{3,}\.eth$/i.test(input.secondaryRef)) e.secondaryRef = 'Use um endereço 0x ou um nome .eth.'
  return e
}

export const walletHandlers = [
  route('get', '/wallets', ({ request }) => {
    const user = requireUser(request)
    return HttpResponse.json<WalletsResponse>(db().wallets[user.id] ?? { primary: null, secondary: null })
  }),

  route<{ role: WalletRole }>('put', '/wallets/:role', async ({ request, params }) => {
    const user = requireUser(request)
    if (params.role !== 'primary' && params.role !== 'secondary') return apiError(404, 'NOT_FOUND', 'Carteira inexistente.')
    const body = await readJson<WalletInput>(request)
    const errors = validate(body)
    if (Object.keys(errors).length) return validationError(errors)
    const s = db()
    const slot = (s.wallets[user.id] ??= { primary: null, secondary: null })
    const other = params.role === 'primary' ? slot.secondary : slot.primary
    if (other && other.address.toLowerCase() === body.address!.toLowerCase()) {
      return validationError({ address: 'Este endereço já está cadastrado na outra carteira.' })
    }
    const prev = slot[params.role]
    const wallet: Wallet = {
      role: params.role,
      displayName: body.displayName!.trim(),
      nickname: body.nickname!.trim(),
      network: body.network!,
      profileName: body.profileName!.trim(),
      address: body.address!.trim(),
      secondaryRef: body.secondaryRef?.trim() || null,
      provider: body.provider!,
      referralCode: body.referralCode!.trim(),
      email: body.email!.trim().toLowerCase(),
      ensName: body.ensName!.trim().toLowerCase().replace(/\.eth$/, ''),
      connected: prev?.address === body.address ? (prev?.connected ?? false) : false,
      version: (prev?.version ?? 0) + 1,
      updatedAt: new Date().toISOString(),
    }
    slot[params.role] = wallet
    persist()
    return HttpResponse.json<Wallet>(wallet)
  }),

  route<{ role: WalletRole }>('post', '/wallets/:role/connect', async ({ request, params }) => {
    const user = requireUser(request)
    const s = db()
    const wallet = s.wallets[user.id]?.[params.role]
    if (!wallet) return apiError(404, 'NOT_FOUND', 'Carteira não cadastrada.')
    const body = await readJson<ConnectWalletRequest>(request)
    if (s.config.walletRejects) return apiError(409, 'WALLET_REJECTED', 'A conexão foi recusada na carteira.')
    if (body.network && NETWORKS.includes(body.network)) wallet.network = body.network
    wallet.connected = true
    wallet.version += 1
    persist()
    return HttpResponse.json<Wallet>(wallet)
  }),

  route<{ role: WalletRole }>('post', '/wallets/:role/disconnect', ({ request, params }) => {
    const user = requireUser(request)
    const wallet = db().wallets[user.id]?.[params.role]
    if (!wallet) return apiError(404, 'NOT_FOUND', 'Carteira não cadastrada.')
    wallet.connected = false
    wallet.version += 1
    persist()
    return HttpResponse.json<Wallet>(wallet)
  }),
]
