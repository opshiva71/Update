import { AlertTriangle, Loader2 } from 'lucide-react'
import { useAccount, useSwitchChain } from 'wagmi'
import { toast } from 'sonner'
import { ARC_CHAIN_ID } from '@/lib/chain'
import { describeError, isUserRejection } from '@/lib/format'

/** True when a wallet is connected but not on Arc Mainnet. */
export function useWrongNetwork(): boolean {
  const { isConnected, chainId } = useAccount()
  return isConnected && chainId !== ARC_CHAIN_ID
}

export function useSwitchToArc() {
  const { switchChainAsync, isPending } = useSwitchChain()
  const switchToArc = async () => {
    try {
      await switchChainAsync({ chainId: ARC_CHAIN_ID })
    } catch (error) {
      if (!isUserRejection(error)) toast.error(describeError(error))
    }
  }
  return { switchToArc, isSwitching: isPending }
}

export function NetworkBanner() {
  const { chainId } = useAccount()
  const wrong = useWrongNetwork()
  const { switchToArc, isSwitching } = useSwitchToArc()

  if (!wrong) return null

  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between"
      style={{ background: 'var(--warning-bg)', border: '1px solid var(--border)' }}
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 size-5 shrink-0 text-warning" />
        <div>
          <p className="text-sm font-semibold text-ink">Wrong network</p>
          <p className="text-pretty text-sm text-muted">
            Your wallet is on chain {chainId ?? 'unknown'}. PayNova works only on Arc Mainnet (chain {ARC_CHAIN_ID}). Switch to send or receive USDC.
          </p>
        </div>
      </div>
      <button
        onClick={() => void switchToArc()}
        disabled={isSwitching}
        className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-on-accent disabled:opacity-50"
      >
        {isSwitching && <Loader2 className="size-4 animate-spin" />}
        Switch to Arc Mainnet
      </button>
    </div>
  )
}
