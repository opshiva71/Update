import { ConnectKitButton } from 'connectkit'
import { Loader2, Wallet } from 'lucide-react'
import { shortAddress } from '@/lib/format'

/** Opens the ConnectKit wallet modal (MetaMask, injected wallets, WalletConnect when configured). */
export function WalletButton({ size = 'md' }: { size?: 'md' | 'lg' }) {
  return (
    <ConnectKitButton.Custom>
      {({ isConnected, isConnecting, show, address }) => (
        <button
          onClick={show}
          className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-transform active:scale-[0.98] ${
            isConnected ? 'inner text-ink hover:bg-surface-strong' : 'bg-accent text-on-accent hover:opacity-90'
          } ${size === 'lg' ? 'min-h-12 w-full px-6 text-base' : 'min-h-11 px-4 text-sm'}`}
        >
          {isConnecting ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Wallet className="size-4" />
          )}
          <span className={isConnected ? 'mono text-xs' : ''}>
            {isConnecting ? 'Connecting…' : isConnected && address ? shortAddress(address) : 'Connect wallet'}
          </span>
        </button>
      )}
    </ConnectKitButton.Custom>
  )
}
