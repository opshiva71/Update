import { useMemo, useState } from 'react'
import { Download, ExternalLink, History as HistoryIcon, Loader2, RefreshCw } from 'lucide-react'
import { useAccount } from 'wagmi'
import { buildAddressExplorerUrl } from '@/onchain-facts'
import { useActivity } from '@/hooks/useActivity'
import { ARC_CHAIN_ID } from '@/lib/chain'
import { formatDate, formatUsdcDisplay } from '@/lib/format'
import { ActivityRow } from './ActivityRow'
import { ConnectPrompt } from './ConnectPrompt'

type Filter = 'all' | 'out' | 'in'
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'out', label: 'Sent' },
  { id: 'in', label: 'Received' },
]

export function HistoryView() {
  const { address, isConnected } = useAccount()
  const { items, scanning, scanError, searchedSince, loadOlder, refresh } = useActivity()
  const [filter, setFilter] = useState<Filter>('all')
  const visible = useMemo(() => items.filter((i) => filter === 'all' || i.direction === filter || i.direction === 'self'), [items, filter])

  const exportCsv = () => {
    const rows = [
      ['date_utc', 'direction', 'counterparty', 'amount_usdc', 'status', 'tx_hash'],
      ...visible.map((i) => [
        i.timestamp > 0 ? new Date(i.timestamp * 1000).toISOString() : '',
        i.direction,
        i.counterparty,
        formatUsdcDisplay(i.amount, 2).replace(/,/g, ''),
        i.status,
        i.hash,
      ]),
    ]
    const blob = new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'paynova-history.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  if (!isConnected || !address) return <ConnectPrompt title="Transaction history" />

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="display text-3xl font-bold text-ink">History</h1>
          <p className="mt-1 text-sm text-muted">USDC transfers read directly from Arc Mainnet.</p>
        </div>
        <button
          onClick={refresh}
          disabled={scanning}
          aria-label="Refresh activity"
          className="inner inline-flex size-11 shrink-0 items-center justify-center rounded-xl text-ink hover:bg-surface-strong disabled:opacity-50"
        >
          <RefreshCw className={`size-4 ${scanning ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="flex items-center justify-between gap-3">
        <div role="tablist" aria-label="Filter transactions" className="inner inline-flex rounded-xl p-1">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              role="tab"
              aria-selected={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={`min-h-9 rounded-lg px-4 text-sm font-semibold transition-colors ${
                filter === f.id ? 'bg-accent text-on-accent' : 'text-muted hover:text-ink'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <button
          onClick={exportCsv}
          disabled={visible.length === 0}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold text-link hover:underline disabled:opacity-40"
        >
          <Download className="size-4" /> Export CSV
        </button>
      </div>

      <section className="glass rounded-3xl p-5">
        {visible.length > 0 ? (
          <ul className="divide-y divide-[var(--border)]">
            {visible.map((item) => (
              <ActivityRow key={item.key} item={item} />
            ))}
          </ul>
        ) : scanning ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="skeleton h-14 w-full" />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center py-8 text-center">
            <div className="inner flex size-12 items-center justify-center rounded-full text-subtle">
              <HistoryIcon className="size-5" />
            </div>
            <p className="mt-3 text-sm font-semibold text-ink">No transfers found yet</p>
            <p className="mt-1 max-w-xs text-pretty text-sm text-muted">
              {scanError ?? 'Nothing in the period searched. Search further back, or open the full history on the explorer.'}
            </p>
          </div>
        )}

        {visible.length > 0 && scanError && <p className="mt-3 text-sm text-danger">{scanError}</p>}

        <div className="mt-4 space-y-3 border-t border-line pt-4">
          <p className="text-pretty text-xs text-subtle">
            {searchedSince
              ? `Searched back to ${formatDate(searchedSince)}. Older transfers are not shown here.`
              : scanning
                ? 'Searching recent blocks…'
                : 'Search period unavailable.'}{' '}
            Payments you send from PayNova always appear here.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={loadOlder}
              disabled={scanning}
              className="inner inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-ink hover:bg-surface-strong disabled:opacity-50"
            >
              {scanning && <Loader2 className="size-4 animate-spin" />}
              Search older activity
            </button>
            <a
              href={buildAddressExplorerUrl(ARC_CHAIN_ID, address)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-link hover:underline"
            >
              Full history on explorer <ExternalLink className="size-3.5" />
            </a>
          </div>
        </div>
      </section>
    </div>
  )
}
