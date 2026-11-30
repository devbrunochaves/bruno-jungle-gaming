import Big from 'big.js'
import type { EthAmount } from '@/contracts'

/**
 * Aritmética decimal para valores em ETH.
 * Todos os valores entram e saem como string; nada passa por `number`.
 */
Big.DP = 18
Big.RM = Big.roundHalfUp

export const eth = (value: EthAmount | number | Big): Big => new Big(value)

export function add(...values: EthAmount[]): EthAmount {
  return values.reduce((acc, v) => acc.plus(v), new Big(0)).toString()
}

export function sub(a: EthAmount, b: EthAmount): EthAmount {
  return new Big(a).minus(b).toString()
}

export function mul(a: EthAmount, qty: number): EthAmount {
  if (!Number.isInteger(qty)) throw new Error('Quantidade deve ser inteira')
  return new Big(a).times(qty).toString()
}

export function percent(a: EthAmount, pct: number): EthAmount {
  return new Big(a).times(pct).div(100).round(6, Big.roundDown).toString()
}

export function max(a: EthAmount, b: EthAmount): EthAmount {
  return new Big(a).gte(b) ? a : b
}

export function min(a: EthAmount, b: EthAmount): EthAmount {
  return new Big(a).lte(b) ? a : b
}

export function cmp(a: EthAmount, b: EthAmount): number {
  return new Big(a).cmp(b)
}

export function isZero(a: EthAmount): boolean {
  return new Big(a).eq(0)
}

/** Valida string decimal positiva (até 18 casas). */
export function isValidEth(value: string): boolean {
  return /^\d{1,9}(\.\d{1,18})?$/.test(value.trim())
}

/**
 * Formata para exibição preservando a precisão: mínimo 2 casas,
 * mantém casas significativas existentes (ex.: 0.016, 26.846).
 */
export function formatEth(value: EthAmount, opts: { withUnit?: boolean } = {}): string {
  const b = new Big(value)
  const [, dec = ''] = b.toFixed().split('.')
  const decimals = Math.max(2, dec.replace(/0+$/, '').length)
  const text = b.toFixed(Math.min(decimals, 6))
  return opts.withUnit === false ? text : `${text} ETH`
}
