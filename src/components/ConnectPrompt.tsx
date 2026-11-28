import { Loader2, ShieldCheck, Zap } from 'lucide-react'
import { useAccount } from 'wagmi'
import { WALLETCONNECT_PROJECT_ID } from '@/config'
import { WalletButton } from './WalletButton'

/** Shown wherever a feature needs a wallet. Never fakes a connection. */
export function ConnectPrompt({ title = 'Connect your wallet' }: { title?: string }) {
  const { status } = useAccount()
  const restoring = status === 'reconnecting'

  if (restoring) {
    return (
      <section className="glass flex items-center justify-center gap-3 rounded-3xl p-10 text-sm text-muted">
        <Loader2 className="size-5 animate-spin" /> Restoring your wallet session…
      </section>
    )
  }

  return (
    <section className="glass rounded-3xl p-6 text-center sm:p-10">
      <h1 className="display text-balance text-3xl font-bold text-ink">{title}</h1>
      <p className="mx-auto mt-2 max-w-sm text-pretty text-sm text-muted">
        PayNova sends and receives USDC on Arc Mainnet. Connect MetaMask or another EVM wallet to see your balance and activity.
      </p>
      <div className="mx-auto mt-6 max-w-xs">
        <WalletButton size="lg" />
      </div>
      <ul className="mx-auto mt-6 max-w-xs space-y-2 text-left text-xs text-muted">
        <li className="flex items-center gap-2">
          <ShieldCheck className="size-4 shrink-0 text-success" /> Your keys stay in your wallet. PayNova never holds funds.
        </li>
        <li className="flex items-center gap-2">
          <Zap className="size-4 shrink-0 text-success" /> Network fees on Arc are paid in USDC.
        </li>
      </ul>
      {!WALLETCONNECT_PROJECT_ID && (
        <p className="mx-auto mt-5 max-w-sm text-pretty text-xs text-subtle">
          Browser wallets such as MetaMask are supported. WalletConnect for mobile wallets turns on once the app owner adds a WalletConnect project ID.
        </p>
      )}
    </section>
  )
}
