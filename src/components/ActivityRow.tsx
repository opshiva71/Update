import { ArrowDownLeft, ArrowUpRight, ExternalLink, Loader2, Repeat2 } from 'lucide-react'
import { buildTxExplorerUrl } from '@/onchain-facts'
import type { ActivityItem, TxStatus } from '@/hooks/useActivity'
import { ARC_CHAIN_ID } from '@/lib/chain'
import { formatDate, formatUsdcDisplay, shortAddress, shortHash } from '@/lib/format'

export function StatusBadge({ status }: { status: TxStatus }) {
  const map = {
    success: { label: 'Successful', color: 'var(--success)', bg: 'var(--success-bg)' },
    failed: { label: 'Failed', color: 'var(--danger)', bg: 'var(--danger-bg)' },
    pending: { label: 'Pending', color: 'var(--warning)', bg: 'var(--warning-bg)' },
  }[status]
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold"
      style={{ color: map.color, background: map.bg }}
    >
      {status === 'pending' && <Loader2 className="size-3 animate-spin" />}
      {map.label}
    </span>
  )
}

export function ActivityRow({ item, compact = false }: { item: ActivityItem; compact?: boolean }) {
  const incoming = item.direction === 'in'
  const Icon = item.direction === 'self' ? Repeat2 : incoming ? ArrowDownLeft : ArrowUpRight
  const sign = item.direction === 'self' ? '' : incoming ? '+' : '-'
  const label = item.direction === 'self' ? 'To yourself' : incoming ? 'From' : 'To'

  return (
    <li className="flex items-center gap-3 py-3.5">
      <div
        className="flex size-10 shrink-0 items-center justify-center rounded-full"
        style={{
          background: incoming ? 'var(--success-bg)' : 'var(--surface-muted)',
          color: incoming ? 'var(--success)' : 'var(--ink)',
        }}
      >
        <Icon className="size-[18px]" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-3">
          <p className="truncate text-sm font-semibold text-ink">
            {label} <span className="mono text-xs font-medium text-muted" title={item.counterparty}>{shortAddress(item.counterparty)}</span>
          </p>
          <p
            className="display shrink-0 text-sm font-bold tabular-nums"
            style={{ color: item.status === 'failed' ? 'var(--subtle)' : incoming ? 'var(--success)' : 'var(--ink)' }}
          >
            {item.status === 'failed' ? '' : sign}
            {formatUsdcDisplay(item.amount)} <span className="text-xs font-medium text-subtle">USDC</span>
          </p>
        </div>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p className="text-xs text-subtle">
            {item.timestamp > 0 ? formatDate(item.timestamp) : 'Loading date…'}
            {!compact && (
              <>
                {' · '}
                <span className="mono">{shortHash(item.hash)}</span>
              </>
            )}
          </p>
          <div className="flex items-center gap-2.5">
            <StatusBadge status={item.status} />
            <a
              href={buildTxExplorerUrl(ARC_CHAIN_ID, item.hash)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-link hover:underline"
              aria-label="View transaction on explorer"
            >
              Explorer <ExternalLink className="size-3" />
            </a>
          </div>
        </div>
      </div>
    </li>
  )
}
