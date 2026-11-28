import { useState } from 'react'
import { ArrowDownLeft, Check, Copy, ExternalLink, Send } from 'lucide-react'
import { TokenUSDC } from '@web3icons/react'
import { useAccount } from 'wagmi'
import { toast } from 'sonner'
import { buildAddressExplorerUrl } from '@/onchain-facts'
import { useUsdcBalance } from '@/hooks/useUsdc'
import { useActivity } from '@/hooks/useActivity'
import { ARC_CHAIN_ID } from '@/lib/chain'
import { copyText } from '@/lib/clipboard'
import { formatUsdcDisplay, shortAddress } from '@/lib/format'
import { ActivityRow } from './ActivityRow'
import { ConnectPrompt } from './ConnectPrompt'
import { useWrongNetwork } from './NetworkBanner'
import type { Tab } from './Shell'

export function Dashboard({ onNavigate }: { onNavigate: (tab: Tab) => void }) {
  const { address, isConnected } = useAccount()
  const { balance, isLoading, isError } = useUsdcBalance()
  const { items, scanning, scanError } = useActivity()
  const wrong = useWrongNetwork()
  const [copied, setCopied] = useState(false)

  if (!isConnected || !address) return <ConnectPrompt title="Your USDC, on Arc" />

  const copy = async () => {
    if (await copyText(address)) {
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } else {
      toast.error('Could not copy. Select the address and copy it manually.')
    }
  }

  const recent = items.slice(0, 5)

  return (
    <div className="space-y-4">
      <section className="glass rounded-3xl p-6">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-[0.08em] text-subtle">USDC balance</span>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: wrong ? 'var(--warning)' : 'var(--success)' }}>
            <span className="size-2 rounded-full" style={{ background: wrong ? 'var(--warning)' : 'var(--success)' }} />
            {wrong ? 'Wrong network' : 'Arc Mainnet'}
          </span>
        </div>

        <div className="mt-3 flex items-center gap-3">
          <TokenUSDC variant="branded" size={36} />
          {isLoading ? (
            <div className="skeleton h-11 w-48" />
          ) : isError || !balance ? (
            <span className="text-sm text-danger">Balance unavailable. Retrying…</span>
          ) : (
            <p className="display text-5xl font-bold tabular-nums text-ink">
              {formatUsdcDisplay(balance.raw)}
              <span className="ml-2 text-xl font-medium text-subtle">USDC</span>
            </p>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2 text-xs text-muted">
          <span className="mono rounded-lg px-2.5 py-1.5 inner" title={address}>
            {shortAddress(address)}
          </span>
          <button onClick={() => void copy()} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 font-semibold text-link hover:bg-surface-muted">
            {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          <a
            href={buildAddressExplorerUrl(ARC_CHAIN_ID, address)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 font-semibold text-link hover:bg-surface-muted"
          >
            Explorer <ExternalLink className="size-3.5" />
          </a>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <button
            onClick={() => onNavigate('send')}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-accent text-sm font-semibold text-on-accent transition-transform hover:opacity-90 active:scale-[0.98]"
          >
            <Send className="size-4" /> Send
          </button>
          <button
            onClick={() => onNavigate('receive')}
            className="inner inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl text-sm font-semibold text-ink transition-transform hover:bg-surface-strong active:scale-[0.98]"
          >
            <ArrowDownLeft className="size-4" /> Receive
          </button>
        </div>
      </section>

      <section className="glass rounded-3xl p-5">
        <div className="flex items-center justify-between">
          <h2 className="display text-lg font-bold text-ink">Recent transactions</h2>
          <button onClick={() => onNavigate('history')} className="min-h-9 px-1 text-xs font-semibold text-link hover:underline">
            View all
          </button>
        </div>
        {recent.length > 0 ? (
          <ul className="mt-1 divide-y divide-[var(--border)]">
            {recent.map((item) => (
              <ActivityRow key={item.key} item={item} compact />
            ))}
          </ul>
        ) : scanning ? (
          <div className="mt-4 space-y-3">
            <div className="skeleton h-12 w-full" />
            <div className="skeleton h-12 w-full" />
          </div>
        ) : (
          <p className="mt-3 text-pretty text-sm text-muted">
            {scanError ?? 'No USDC transfers found in the recent blocks searched. Open History to search further back.'}
          </p>
        )}
      </section>
    </div>
  )
}
