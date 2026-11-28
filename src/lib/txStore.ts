import { useSyncExternalStore } from 'react'

/**
 * Payments submitted from this browser. Only real transaction hashes are stored;
 * their status is always read back from the chain, never trusted from here.
 */
export interface SubmittedTx {
  hash: `0x${string}`
  from: `0x${string}`
  to: `0x${string}`
  /** Raw 6-decimal USDC amount as a decimal string. */
  amount: string
  /** Unix seconds when the wallet returned the hash. */
  submittedAt: number
  chainId: number
}

const KEY = 'paynova:submitted:v1'
const listeners = new Set<() => void>()
let cache: SubmittedTx[] | null = null

function read(): SubmittedTx[] {
  if (cache) return cache
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    cache = Array.isArray(parsed) ? (parsed as SubmittedTx[]) : []
  } catch {
    cache = []
  }
  return cache
}

export function addSubmittedTx(tx: SubmittedTx): void {
  const next = [tx, ...read().filter((t) => t.hash.toLowerCase() !== tx.hash.toLowerCase())].slice(0, 200)
  cache = next
  localStorage.setItem(KEY, JSON.stringify(next))
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useSubmittedTxs(): SubmittedTx[] {
  return useSyncExternalStore(subscribe, read, read)
}
