import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useAccount, usePublicClient } from 'wagmi'
import { useQuery } from '@tanstack/react-query'
import { erc20Abi, getAbiItem, type Log } from 'viem'
import { ARC_CHAIN_ID, USDC_ADDRESS } from '@/lib/chain'
import { useSubmittedTxs } from '@/lib/txStore'

export type TxStatus = 'pending' | 'success' | 'failed'

export interface ActivityItem {
  key: string
  hash: `0x${string}`
  direction: 'out' | 'in' | 'self'
  counterparty: `0x${string}`
  /** Raw 6-decimal USDC amount. */
  amount: bigint
  /** Unix seconds. */
  timestamp: number
  status: TxStatus
}

interface ActivityValue {
  items: ActivityItem[]
  scanning: boolean
  scanError: string | null
  /** Unix seconds of the oldest block searched, or null before the first scan finishes. */
  searchedSince: number | null
  loadOlder: () => void
  refresh: () => void
}

const CHUNK_BLOCKS = 2000n
const CHUNKS_PER_PAGE = 6
const REFRESH_MS = 20_000
const TRANSFER_EVENT = getAbiItem({ abi: erc20Abi, name: 'Transfer' })

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  let delay = 1200
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn()
    } catch (error) {
      const text = `${(error as Error)?.message ?? ''} ${(error as { shortMessage?: string })?.shortMessage ?? ''}`.toLowerCase()
      const limited = text.includes('rate limit') || text.includes('429') || text.includes('-32005')
      if (!limited || attempt >= 4) throw error
      await sleep(delay)
      delay *= 2
    }
  }
}

interface ScannedLog {
  hash: `0x${string}`
  logIndex: number
  blockNumber: bigint
  from: `0x${string}`
  to: `0x${string}`
  value: bigint
}

interface CacheShape {
  logs: { hash: `0x${string}`; logIndex: number; blockNumber: string; from: `0x${string}`; to: `0x${string}`; value: string }[]
  times: [string, number][]
  lowest: string | null
  highest: string | null
  searchedSince: number | null
}

const cacheKey = (address: string) => `paynova:activity:v1:${ARC_CHAIN_ID}:${address.toLowerCase()}`
/** If the app was closed longer than this many blocks (about 8 hours), the gap is not rescanned automatically. */
const MAX_GAP_BLOCKS = 60_000n
const MAX_CACHED_LOGS = 1000

/** Reads previously found transfers. Everything cached came from the chain; nothing is invented. */
function loadCache(address: string | undefined): CacheShape | null {
  if (!address) return null
  try {
    const raw = localStorage.getItem(cacheKey(address))
    return raw ? (JSON.parse(raw) as CacheShape) : null
  } catch {
    return null
  }
}

const ActivityContext = createContext<ActivityValue | null>(null)

/** Remounts the scanner whenever the connected wallet changes, so no state leaks between wallets. */
export function ActivityProvider({ children }: { children: ReactNode }) {
  const { address } = useAccount()
  return (
    <ActivityScanner key={address ?? 'disconnected'} address={address}>
      {children}
    </ActivityScanner>
  )
}

function ActivityScanner({ address, children }: { address: `0x${string}` | undefined; children: ReactNode }) {
  const client = usePublicClient({ chainId: ARC_CHAIN_ID })
  const submitted = useSubmittedTxs()

  const [cached] = useState(() => loadCache(address))
  const [logs, setLogs] = useState<Map<string, ScannedLog>>(
    () =>
      new Map(
        (cached?.logs ?? []).map((l) => [`${l.hash}:${l.logIndex}`, { ...l, blockNumber: BigInt(l.blockNumber), value: BigInt(l.value) }]),
      ),
  )
  const [blockTimes, setBlockTimes] = useState<Map<string, number>>(() => new Map(cached?.times ?? []))
  const [scanning, setScanning] = useState(false)
  const [scanError, setScanError] = useState<string | null>(null)
  const [searchedSince, setSearchedSince] = useState<number | null>(cached?.searchedSince ?? null)
  const [initialRange] = useState(() => ({
    lowest: cached?.lowest ? BigInt(cached.lowest) : null,
    highest: cached?.highest ? BigInt(cached.highest) : null,
  }))
  const [range, setRange] = useState<{ lowest: bigint | null; highest: bigint | null }>(initialRange)

  const busy = useRef(false)
  const lowest = useRef<bigint | null>(null)
  const highest = useRef<bigint | null>(null)
  const generation = useRef(0)

  // Persist what has been found so history survives reloads and grows over time.
  useEffect(() => {
    if (!address) return
    const newest = [...logs.values()].sort((a, b) => (a.blockNumber < b.blockNumber ? 1 : -1)).slice(0, MAX_CACHED_LOGS)
    const keep = new Set(newest.map((l) => l.blockNumber.toString()))
    const data: CacheShape = {
      logs: newest.map((l) => ({ ...l, blockNumber: l.blockNumber.toString(), value: l.value.toString() })),
      times: [...blockTimes.entries()].filter(([b]) => keep.has(b)),
      lowest: range.lowest?.toString() ?? null,
      highest: range.highest?.toString() ?? null,
      searchedSince,
    }
    try {
      localStorage.setItem(cacheKey(address), JSON.stringify(data))
    } catch {
      // Storage full or unavailable: history still works for this session.
    }
  }, [address, logs, blockTimes, range, searchedSince])

  const syncRange = useCallback(() => setRange({ lowest: lowest.current, highest: highest.current }), [])

  const fetchTimes = useCallback(
    async (blocks: bigint[], gen: number) => {
      if (!client) return
      const unique = [...new Set(blocks.map((b) => b.toString()))]
      const out = new Map<string, number>()
      for (let i = 0; i < unique.length; i += 20) {
        const slice = unique.slice(i, i + 20)
        const results = await withRetry(() =>
          Promise.all(slice.map((b) => client.getBlock({ blockNumber: BigInt(b), includeTransactions: false }))),
        )
        results.forEach((blk, idx) => out.set(slice[idx], Number(blk.timestamp)))
        if (gen !== generation.current) return
        await sleep(300)
      }
      if (gen !== generation.current) return
      setBlockTimes((prev) => new Map([...prev, ...out]))
    },
    [client],
  )

  /** Scans [from, to] in chunks, newest first, adding every Transfer into or out of the wallet. */
  const scanRange = useCallback(
    async (from: bigint, to: bigint, maxChunks: number, gen: number) => {
      if (!client || !address) return
      const found: ScannedLog[] = []
      let cursor = to
      let chunks = 0
      while (cursor >= from && chunks < maxChunks) {
        const start = cursor - CHUNK_BLOCKS + 1n > from ? cursor - CHUNK_BLOCKS + 1n : from
        const [sent, received] = await withRetry(() =>
          Promise.all([
            client.getLogs({ address: USDC_ADDRESS, event: TRANSFER_EVENT, args: { from: address }, fromBlock: start, toBlock: cursor }),
            client.getLogs({ address: USDC_ADDRESS, event: TRANSFER_EVENT, args: { to: address }, fromBlock: start, toBlock: cursor }),
          ]),
        )
        if (gen !== generation.current) return
        for (const log of [...sent, ...received] as Log<bigint, number, false, typeof TRANSFER_EVENT>[]) {
          if (!log.transactionHash || log.logIndex === null || log.blockNumber === null || !log.args.from || !log.args.to) continue
          found.push({
            hash: log.transactionHash,
            logIndex: log.logIndex,
            blockNumber: log.blockNumber,
            from: log.args.from,
            to: log.args.to,
            value: log.args.value ?? 0n,
          })
        }
        lowest.current = start
        chunks++
        cursor = start - 1n
        await sleep(350)
      }
      if (gen !== generation.current) return
      setLogs((prev) => {
        const next = new Map(prev)
        for (const l of found) next.set(`${l.hash}:${l.logIndex}`, l)
        return next
      })
      await fetchTimes(found.map((l) => l.blockNumber), gen)
    },
    [client, address, fetchTimes],
  )

  const updateSearchedSince = useCallback(
    async (gen: number) => {
      if (!client || lowest.current === null) return
      const blk = await withRetry(() => client.getBlock({ blockNumber: lowest.current as bigint, includeTransactions: false }))
      if (gen === generation.current) setSearchedSince(Number(blk.timestamp))
    },
    [client],
  )

  const runInitial = useCallback(async () => {
    if (!client || !address || busy.current) return
    busy.current = true
    const gen = generation.current
    setScanning(true)
    setScanError(null)
    try {
      const head = await withRetry(() => client.getBlockNumber())
      const cachedHigh = initialRange.highest
      const cachedLow = initialRange.lowest
      if (cachedHigh !== null && cachedLow !== null && head - cachedHigh <= MAX_GAP_BLOCKS) {
        // Continue from the saved window: fill the gap since the last visit, keep the older edge.
        lowest.current = cachedLow
        highest.current = cachedHigh
        if (head > cachedHigh) {
          const gapChunks = Number((head - cachedHigh) / CHUNK_BLOCKS) + 1
          await scanRange(cachedHigh + 1n, head, gapChunks, gen)
          lowest.current = cachedLow
          highest.current = head
        }
      } else {
        highest.current = head
        lowest.current = head + 1n
        await scanRange(0n, head, CHUNKS_PER_PAGE, gen)
        await updateSearchedSince(gen)
      }
      syncRange()
      const known = new Set((cached?.times ?? []).map(([b]) => b))
      const missing = (cached?.logs ?? []).filter((l) => !known.has(l.blockNumber)).map((l) => BigInt(l.blockNumber))
      if (missing.length > 0) await fetchTimes(missing, gen)
    } catch {
      if (gen === generation.current) setScanError('Could not load recent activity from Arc Mainnet. Try again in a moment.')
    } finally {
      if (gen === generation.current) {
        setScanning(false)
        busy.current = false
      }
    }
  }, [client, address, initialRange, cached, scanRange, fetchTimes, updateSearchedSince, syncRange])

  const loadOlder = useCallback(async () => {
    if (!client || !address || busy.current || lowest.current === null || lowest.current <= 0n) return
    busy.current = true
    const gen = generation.current
    setScanning(true)
    setScanError(null)
    try {
      await scanRange(0n, lowest.current - 1n, CHUNKS_PER_PAGE, gen)
      await updateSearchedSince(gen)
      syncRange()
    } catch {
      if (gen === generation.current) setScanError('Could not search older activity right now. Try again in a moment.')
    } finally {
      if (gen === generation.current) {
        setScanning(false)
        busy.current = false
      }
    }
  }, [client, address, scanRange, updateSearchedSince, syncRange])

  const refresh = useCallback(async () => {
    if (!client || !address || busy.current || highest.current === null) return
    busy.current = true
    const gen = generation.current
    try {
      const head = await withRetry(() => client.getBlockNumber())
      if (head > highest.current) {
        const from = highest.current + 1n
        const prevLowest = lowest.current
        const chunks = Math.min(Number((head - from) / CHUNK_BLOCKS) + 1, 40)
        await scanRange(from, head, chunks, gen)
        lowest.current = prevLowest
        highest.current = head
        syncRange()
      }
    } catch {
      // Background refresh failures stay silent; the next tick retries.
    } finally {
      if (gen === generation.current) busy.current = false
    }
  }, [client, address, scanRange, syncRange])

  useEffect(() => {
    if (address) void runInitial()
    return () => {
      generation.current += 1
      busy.current = false
      lowest.current = null
      highest.current = null
    }
  }, [address, runInitial])

  useEffect(() => {
    if (!address) return
    const id = setInterval(() => void refresh(), REFRESH_MS)
    return () => clearInterval(id)
  }, [address, refresh])

  // Receipts for payments sent from this browser: the only source of their status.
  const mine = useMemo(
    () => submitted.filter((t) => address && t.from.toLowerCase() === address.toLowerCase() && t.chainId === ARC_CHAIN_ID),
    [submitted, address],
  )
  const receipts = useQuery({
    queryKey: ['paynova-receipts', mine.map((t) => t.hash)],
    enabled: !!client && mine.length > 0,
    refetchInterval: (query) => {
      const data = query.state.data
      return data && Object.values(data).every((s) => s !== 'pending') ? false : 4000
    },
    queryFn: async () => {
      const out: Record<string, TxStatus> = {}
      for (const tx of mine.slice(0, 50)) {
        try {
          const receipt = await withRetry(() => (client as NonNullable<typeof client>).getTransactionReceipt({ hash: tx.hash }))
          out[tx.hash] = receipt.status === 'success' ? 'success' : 'failed'
        } catch (error) {
          const name = (error as { name?: string })?.name ?? ''
          if (name.includes('TransactionReceiptNotFound') || name.includes('NotFound')) out[tx.hash] = 'pending'
          else throw error
        }
      }
      return out
    },
  })

  const items = useMemo<ActivityItem[]>(() => {
    if (!address) return []
    const me = address.toLowerCase()
    const map = new Map<string, ActivityItem>()

    for (const l of logs.values()) {
      const out = l.from.toLowerCase() === me
      const inn = l.to.toLowerCase() === me
      map.set(`${l.hash}:${l.logIndex}`, {
        key: `${l.hash}:${l.logIndex}`,
        hash: l.hash,
        direction: out && inn ? 'self' : out ? 'out' : 'in',
        counterparty: out ? l.to : l.from,
        amount: l.value,
        timestamp: blockTimes.get(l.blockNumber.toString()) ?? 0,
        // A Transfer log only exists in a transaction that succeeded.
        status: 'success',
      })
    }

    for (const tx of mine) {
      const status = receipts.data?.[tx.hash] ?? 'pending'
      const scannedKey = [...map.values()].find((i) => i.hash.toLowerCase() === tx.hash.toLowerCase() && i.direction !== 'in')
      if (scannedKey) continue
      map.set(`local:${tx.hash}`, {
        key: `local:${tx.hash}`,
        hash: tx.hash,
        direction: tx.to.toLowerCase() === me ? 'self' : 'out',
        counterparty: tx.to,
        amount: BigInt(tx.amount),
        timestamp: tx.submittedAt,
        status,
      })
    }

    return [...map.values()].sort((a, b) => {
      if (a.status === 'pending' && b.status !== 'pending') return -1
      if (b.status === 'pending' && a.status !== 'pending') return 1
      return b.timestamp - a.timestamp
    })
  }, [address, logs, blockTimes, mine, receipts.data])

  const value = useMemo<ActivityValue>(
    () => ({
      items,
      scanning,
      scanError,
      searchedSince,
      loadOlder: () => void loadOlder(),
      refresh: () => void refresh(),
    }),
    [items, scanning, scanError, searchedSince, loadOlder, refresh],
  )

  return <ActivityContext.Provider value={value}>{children}</ActivityContext.Provider>
}

export function useActivity(): ActivityValue {
  const ctx = useContext(ActivityContext)
  if (!ctx) throw new Error('useActivity must be used inside ActivityProvider')
  return ctx
}
