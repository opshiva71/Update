import type { ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, ExternalLink, Loader2, ShieldAlert, XCircle } from 'lucide-react'
import { buildTxExplorerUrl } from '@/onchain-facts'
import type { SendState } from '@/hooks/useSendUsdc'
import { ARC_CHAIN_ID } from '@/lib/chain'
import { formatUsdcDisplay, shortHash } from '@/lib/format'

export interface PaymentSummary {
  from: string
  to: string
  amountRaw: bigint
  /** Estimated network fee, already formatted in USDC. */
  feeLabel: string
}

interface PaymentSheetProps {
  open: boolean
  summary: PaymentSummary | null
  state: SendState
  /** Wallet is not on Arc Mainnet right now. */
  wrongNetwork: boolean
  switching: boolean
  onSwitch: () => void
  onConfirm: () => void
  onClose: () => void
  /** Called after a finished payment: clears the form. */
  onDone: () => void
  onRetry: () => void
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5">
      <span className="shrink-0 text-sm text-muted">{label}</span>
      <span className="min-w-0 text-right text-sm font-medium text-ink">{children}</span>
    </div>
  )
}

export function PaymentSheet({ open, summary, state, wrongNetwork, switching, onSwitch, onConfirm, onClose, onDone, onRetry }: PaymentSheetProps) {
  const { phase, hash, message, slow } = state
  const stuck = phase === 'confirming' && !!message
  const canClose = phase === 'idle' || phase === 'failed' || stuck
  const txUrl = hash ? buildTxExplorerUrl(ARC_CHAIN_ID, hash) : undefined

  return (
    <AnimatePresence>
      {open && summary && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={canClose ? onClose : undefined}
        >
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-label="Payment"
            className="relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-line sm:rounded-3xl"
            style={{ background: 'var(--bg)', boxShadow: 'var(--shadow)' }}
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 pb-6 pt-5" style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}>
              {(phase === 'idle' || phase === 'signing') && (
                <>
                  <h2 className="display text-xl font-bold text-ink">Confirm payment</h2>
                  <p className="display mt-4 text-4xl font-bold tabular-nums text-ink">
                    {formatUsdcDisplay(summary.amountRaw)}
                    <span className="ml-2 text-lg font-medium text-subtle">USDC</span>
                  </p>
                  <div className="mt-4 divide-y divide-[var(--border)] rounded-2xl px-4 inner">
                    <Row label="To">
                      <span className="mono break-all text-xs">{summary.to}</span>
                    </Row>
                    <Row label="From">
                      <span className="mono break-all text-xs">{summary.from}</span>
                    </Row>
                    <Row label="Network">Arc Mainnet</Row>
                    <Row label="Estimated fee">{summary.feeLabel} USDC</Row>
                  </div>
                  <div className="mt-4 flex items-start gap-2.5 rounded-xl p-3 text-xs text-ink-2" style={{ background: 'var(--warning-bg)' }}>
                    <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" />
                    <span className="text-pretty">Transactions on Arc Mainnet are final. Check the address carefully: a wrong address cannot be recovered.</span>
                  </div>

                  {message && phase === 'idle' && <p className="mt-3 text-sm text-muted">{message}</p>}

                  {wrongNetwork ? (
                    <button
                      onClick={onSwitch}
                      disabled={switching}
                      className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent text-sm font-semibold text-on-accent disabled:opacity-50"
                    >
                      {switching && <Loader2 className="size-4 animate-spin" />} Switch to Arc Mainnet
                    </button>
                  ) : (
                    <button
                      onClick={onConfirm}
                      disabled={phase === 'signing'}
                      className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent text-sm font-semibold text-on-accent transition-transform active:scale-[0.99] disabled:opacity-60"
                    >
                      {phase === 'signing' ? (
                        <>
                          <Loader2 className="size-4 animate-spin" /> Confirm in your wallet…
                        </>
                      ) : (
                        'Confirm and sign'
                      )}
                    </button>
                  )}
                  <button
                    onClick={onClose}
                    disabled={phase === 'signing'}
                    className="mt-2 min-h-11 w-full rounded-2xl text-sm font-semibold text-muted hover:text-ink disabled:opacity-40"
                  >
                    Cancel
                  </button>
                </>
              )}

              {phase === 'confirming' && (
                <div className="flex flex-col items-center py-4 text-center">
                  <Loader2 className="size-10 animate-spin text-ink" />
                  <h2 className="display mt-4 text-xl font-bold text-ink">Waiting for confirmation</h2>
                  <p className="mt-1 max-w-xs text-pretty text-sm text-muted">
                    Your payment of {formatUsdcDisplay(summary.amountRaw)} USDC is submitted. It is not complete until Arc confirms it.
                  </p>
                  {slow && !message && <p className="mt-2 text-xs text-warning">Taking longer than usual. It is still pending.</p>}
                  {message && <p className="mt-2 max-w-xs text-pretty text-xs text-warning">{message}</p>}
                  {hash && <p className="mono mt-3 text-xs text-subtle">{shortHash(hash)}</p>}
                  {txUrl && (
                    <a href={txUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-link hover:underline">
                      View on explorer <ExternalLink className="size-3.5" />
                    </a>
                  )}
                  {stuck && (
                    <button onClick={onClose} className="mt-3 min-h-11 rounded-xl px-4 text-sm font-semibold text-muted hover:text-ink">
                      Close
                    </button>
                  )}
                </div>
              )}

              {phase === 'success' && (
                <div className="flex flex-col items-center py-4 text-center">
                  <CheckCircle2 className="size-12 text-success" />
                  <h2 className="display mt-4 text-xl font-bold text-ink">Payment confirmed</h2>
                  <p className="display mt-2 text-3xl font-bold tabular-nums text-ink">
                    {formatUsdcDisplay(summary.amountRaw)} <span className="text-base font-medium text-subtle">USDC</span>
                  </p>
                  <p className="mono mt-2 break-all text-xs text-muted">To {summary.to}</p>
                  {txUrl && (
                    <a href={txUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-link hover:underline">
                      View on explorer <ExternalLink className="size-3.5" />
                    </a>
                  )}
                  <button onClick={onDone} className="mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-2xl bg-accent text-sm font-semibold text-on-accent">
                    Done
                  </button>
                </div>
              )}

              {phase === 'failed' && (
                <div className="flex flex-col items-center py-4 text-center">
                  <XCircle className="size-12 text-danger" />
                  <h2 className="display mt-4 text-xl font-bold text-ink">Payment failed</h2>
                  <p className="mt-1 max-w-xs text-pretty text-sm text-muted">{message ?? 'The payment did not go through.'}</p>
                  {txUrl && (
                    <a href={txUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-link hover:underline">
                      View on explorer <ExternalLink className="size-3.5" />
                    </a>
                  )}
                  <button onClick={onRetry} className="mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-2xl bg-accent text-sm font-semibold text-on-accent">
                    Back to review
                  </button>
                  <button onClick={onClose} className="mt-2 min-h-11 w-full rounded-2xl text-sm font-semibold text-muted hover:text-ink">
                    Close
                  </button>
                </div>
              )}
            </div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
