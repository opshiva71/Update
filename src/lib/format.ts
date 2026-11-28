import { Amount } from '@/onchain-money'
import { USDC_DECIMALS_ARC } from './chain'

export const shortAddress = (addr: string) => `${addr.slice(0, 6)}…${addr.slice(-4)}`
export const shortHash = (hash: string) => `${hash.slice(0, 10)}…${hash.slice(-6)}`

/** Formats a raw ERC-20 USDC amount with thousands separators and at least 2 fraction digits (up to 6). */
export function formatUsdcDisplay(raw: bigint, minFraction = 2): string {
  const exact = Amount.fromRaw(raw, USDC_DECIMALS_ARC).toString()
  const [whole, fraction = ''] = exact.split('.')
  const withCommas = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `${withCommas}.${fraction.padEnd(minFraction, '0')}`
}

export function formatDate(unixSeconds: number): string {
  return new Date(unixSeconds * 1000).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

interface ErrorLike {
  code?: number
  shortMessage?: string
  message?: string
  name?: string
  cause?: unknown
}

function flatten(error: unknown): string {
  const e = error as ErrorLike | undefined
  return `${e?.name ?? ''} ${e?.shortMessage ?? ''} ${e?.message ?? ''}`.toLowerCase()
}

export function isUserRejection(error: unknown): boolean {
  const e = error as ErrorLike | undefined
  const cause = e?.cause as ErrorLike | undefined
  if (e?.code === 4001 || cause?.code === 4001) return true
  const text = flatten(error)
  return text.includes('user rejected') || text.includes('user denied') || text.includes('rejected the request')
}

/** Maps a thrown wallet or RPC error to plain language. Never returns raw error text. */
export function describeError(error: unknown): string {
  if (isUserRejection(error)) return 'You cancelled the request in your wallet. Nothing was sent.'
  const text = flatten(error)
  if (text.includes('insufficient funds') || text.includes('exceeds balance') || text.includes('transfer amount exceeds')) {
    return 'Your balance is too low to cover this payment and its network fee.'
  }
  if (text.includes('rate limit') || text.includes('429') || text.includes('-32005')) {
    return 'The network is rate limiting requests right now. Wait a moment and try again.'
  }
  if (text.includes('timeout') || text.includes('timed out') || text.includes('network') || text.includes('fetch') || text.includes('http request failed')) {
    return 'Could not reach Arc Mainnet. Check your connection and try again.'
  }
  if (text.includes('chain mismatch') || text.includes('chain id') || text.includes('does not match')) {
    return 'Your wallet is on a different network. Switch to Arc Mainnet and try again.'
  }
  if (text.includes('reverted') || text.includes('revert')) {
    return 'The transfer was rejected by the USDC contract. Nothing was sent.'
  }
  return 'Something went wrong. Please try again.'
}
