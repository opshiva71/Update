import { useMemo, useState } from 'react'
import { AlertCircle, ArrowRight, Info, Loader2 } from 'lucide-react'
import { TokenUSDC } from '@web3icons/react'
import { isAddress, zeroAddress } from 'viem'
import { useAccount } from 'wagmi'
import { Amount, AmountError, gasTokenToUsdc, parseAmount, usdcToGasToken } from '@/onchain-money'
import { useUsdcBalance } from '@/hooks/useUsdc'
import { useFeeEstimate } from '@/hooks/useFeeEstimate'
import { useSendUsdc } from '@/hooks/useSendUsdc'
import { ARC_CHAIN_ID, USDC_ADDRESS, USDC_DECIMALS_ARC } from '@/lib/chain'
import { formatUsdcDisplay } from '@/lib/format'
import { ConnectPrompt } from './ConnectPrompt'
import { useSwitchToArc, useWrongNetwork } from './NetworkBanner'
import { PaymentSheet, type PaymentSummary } from './PaymentSheet'

type Parsed = { amount: Amount; error?: undefined } | { amount?: undefined; error: string | null }

function parseInput(value: string): Parsed {
  if (value.trim() === '') return { error: null }
  try {
    const amount = parseAmount(ARC_CHAIN_ID, value)
    if (!amount.isPositive()) return { error: 'Enter an amount greater than 0.' }
    return { amount }
  } catch (e) {
    if (e instanceof AmountError && e.code === 'TOO_MANY_FRACTION_DIGITS') return { error: 'USDC supports up to 6 decimal places.' }
    return { error: 'Enter a valid amount.' }
  }
}

export function SendView() {
  const { address, isConnected } = useAccount()
  const wrong = useWrongNetwork()
  const { switchToArc, isSwitching } = useSwitchToArc()
  const { balance, gasBalance, isLoading: balanceLoading } = useUsdcBalance()
  const { state, send, reset, busy } = useSendUsdc()

  const [to, setTo] = useState('')
  const [amountText, setAmountText] = useState('')
  const [sheetOpen, setSheetOpen] = useState(false)
  const [snapshot, setSnapshot] = useState<PaymentSummary | null>(null)

  const recipient = to.trim()
  const recipientError = useMemo(() => {
    if (!recipient) return null
    if (!isAddress(recipient)) return 'Enter a valid wallet address starting with 0x (42 characters).'
    const lower = recipient.toLowerCase()
    if (lower === zeroAddress) return 'The zero address is not a valid recipient.'
    if (lower === USDC_ADDRESS.toLowerCase()) return 'That is the USDC token contract, not a wallet. Funds sent there would be lost.'
    if (address && lower === address.toLowerCase()) return 'That is your own address. Enter someone else’s.'
    return null
  }, [recipient, address])
  const validRecipient = recipient !== '' && recipientError === null ? (recipient as `0x${string}`) : undefined

  const parsed = useMemo(() => parseInput(amountText), [amountText])
  const overBalance = !!parsed.amount && !!balance && parsed.amount.gt(balance)
  const amountError = parsed.error ?? (overBalance ? 'Insufficient USDC balance.' : null)
  const validAmount = parsed.amount && !overBalance ? parsed.amount : undefined

  const fee = useFeeEstimate(validRecipient, validAmount?.raw)
  const feeUsdc = fee.data ? gasTokenToUsdc(ARC_CHAIN_ID, fee.data) : undefined

  const gasError = useMemo(() => {
    if (!validAmount || !fee.data || !gasBalance) return null
    const needed = usdcToGasToken(ARC_CHAIN_ID, validAmount).add(fee.data)
    if (gasBalance.gte(needed)) return null
    return `Not enough USDC left to cover the network fee (about ${fee.data.toFixed(6)} USDC). Lower the amount.`
  }, [validAmount, fee.data, gasBalance])

  const feeFailed = !!validRecipient && !!validAmount && fee.isError
  const feeLabel = fee.data ? fee.data.toFixed(6) : '—'
  const ready = !!validRecipient && !!validAmount && !!fee.data && !gasError && !!gasBalance && !busy

  const setMax = () => {
    if (!balance) return
    const reserve = feeUsdc ? feeUsdc.add(Amount.fromRaw(1n, USDC_DECIMALS_ARC)) : Amount.zero(USDC_DECIMALS_ARC)
    const max = balance.sub(reserve)
    setAmountText(max.isPositive() ? max.toString() : '0')
  }

  const openReview = () => {
    if (!ready || !validRecipient || !validAmount || !address) return
    setSnapshot({ from: address, to: validRecipient, amountRaw: validAmount.raw, feeLabel })
    reset()
    setSheetOpen(true)
  }

  const confirm = () => {
    if (!snapshot) return
    void send(snapshot.to as `0x${string}`, snapshot.amountRaw)
  }

  const closeSheet = () => {
    if (state.phase === 'failed') reset()
    setSheetOpen(false)
  }

  const done = () => {
    reset()
    setSheetOpen(false)
    setTo('')
    setAmountText('')
    setSnapshot(null)
  }

  if (!isConnected || !address) return <ConnectPrompt title="Send USDC" />

  const sheetWrong = wrong

  return (
    <div className="space-y-4">
      <div>
        <h1 className="display text-3xl font-bold text-ink">Send USDC</h1>
        <p className="mt-1 text-sm text-muted">Transfer USDC to any wallet on Arc Mainnet.</p>
      </div>

      <section className="glass space-y-5 rounded-3xl p-5">
        <div>
          <label htmlFor="recipient" className="text-xs font-semibold uppercase tracking-[0.08em] text-subtle">
            Recipient address
          </label>
          <input
            id="recipient"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            placeholder="0x…"
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            aria-invalid={!!recipientError}
            disabled={busy}
            className="mono mt-2 min-h-12 w-full rounded-xl border bg-surface-muted px-3.5 text-sm text-ink outline-none transition-colors placeholder:text-subtle focus:border-[var(--focus)] disabled:opacity-60"
            style={{ borderColor: recipientError ? 'var(--danger)' : 'var(--border)' }}
          />
          {recipientError && (
            <p className="mt-2 flex items-start gap-1.5 text-xs text-danger">
              <AlertCircle className="mt-px size-3.5 shrink-0" /> {recipientError}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="amount" className="text-xs font-semibold uppercase tracking-[0.08em] text-subtle">
            Amount
          </label>
          <div
            className="mt-2 rounded-2xl border bg-surface-muted p-4"
            style={{ borderColor: amountError ? 'var(--danger)' : 'var(--border)' }}
          >
            <div className="flex items-center gap-3">
              <input
                id="amount"
                inputMode="decimal"
                value={amountText}
                onChange={(e) => {
                  const v = e.target.value.replace(/,/g, '.')
                  if (v === '' || /^\d*\.?\d*$/.test(v)) setAmountText(v)
                }}
                placeholder="0.00"
                autoComplete="off"
                aria-invalid={!!amountError}
                disabled={busy}
                className="display w-full min-w-0 bg-transparent text-4xl font-bold tabular-nums text-ink outline-none placeholder:text-subtle disabled:opacity-60"
              />
              <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-ink-2">
                <TokenUSDC variant="branded" size={22} /> USDC
              </span>
            </div>
            <div className="mt-3 flex items-center justify-between text-xs">
              <span className="text-muted">
                Available:{' '}
                {balanceLoading ? (
                  <span className="skeleton inline-block h-3 w-16 align-middle" />
                ) : balance ? (
                  <span className="font-semibold tabular-nums text-ink">{formatUsdcDisplay(balance.raw)} USDC</span>
                ) : (
                  'unavailable'
                )}
              </span>
              <button onClick={setMax} disabled={!balance || busy} className="min-h-9 px-2 font-semibold text-link disabled:opacity-40">
                Max
              </button>
            </div>
          </div>
          {amountError && (
            <p className="mt-2 flex items-start gap-1.5 text-xs text-danger">
              <AlertCircle className="mt-px size-3.5 shrink-0" /> {amountError}
            </p>
          )}
        </div>

        <div className="inner space-y-2 rounded-2xl p-4 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-muted">Network</span>
            <span className="font-medium text-ink">Arc Mainnet</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted">Estimated network fee</span>
            <span className="font-medium tabular-nums text-ink">
              {fee.isFetching && validAmount ? <Loader2 className="inline size-3.5 animate-spin" /> : `${feeLabel} USDC`}
            </span>
          </div>
        </div>

        {gasError && (
          <p className="flex items-start gap-1.5 text-xs text-danger">
            <AlertCircle className="mt-px size-3.5 shrink-0" /> {gasError}
          </p>
        )}
        {feeFailed && !gasError && (
          <p className="flex items-start gap-1.5 text-xs text-danger">
            <AlertCircle className="mt-px size-3.5 shrink-0" /> Could not estimate the network fee. Check your connection and try again.
          </p>
        )}
        {balance && gasBalance && balance.isZero() && (
          <p className="flex items-start gap-1.5 text-xs text-muted">
            <Info className="mt-px size-3.5 shrink-0" /> This wallet holds no USDC on Arc Mainnet yet. Use Receive to get your address.
          </p>
        )}

        {wrong ? (
          <button
            onClick={() => void switchToArc()}
            disabled={isSwitching}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent text-sm font-semibold text-on-accent disabled:opacity-50"
          >
            {isSwitching && <Loader2 className="size-4 animate-spin" />} Switch to Arc Mainnet
          </button>
        ) : (
          <button
            onClick={openReview}
            disabled={!ready}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent text-sm font-semibold text-on-accent transition-transform hover:opacity-90 active:scale-[0.99] disabled:opacity-40"
          >
            Review payment <ArrowRight className="size-4" />
          </button>
        )}
      </section>

      <PaymentSheet
        open={sheetOpen}
        summary={snapshot}
        state={state}
        wrongNetwork={sheetWrong}
        switching={isSwitching}
        onSwitch={() => void switchToArc()}
        onConfirm={confirm}
        onClose={closeSheet}
        onDone={done}
        onRetry={reset}
      />
    </div>
  )
}
