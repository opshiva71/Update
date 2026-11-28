import { useEffect, useState } from 'react'
import { AlertTriangle, Check, Copy } from 'lucide-react'
import QRCode from 'qrcode'
import { useAccount } from 'wagmi'
import { toast } from 'sonner'
import { copyText } from '@/lib/clipboard'
import { ConnectPrompt } from './ConnectPrompt'

function AddressQr({ address }: { address: string }) {
  const [result, setResult] = useState<{ address: string; src: string | null }>({ address: '', src: null })

  useEffect(() => {
    let active = true
    QRCode.toDataURL(address, { width: 480, margin: 2, errorCorrectionLevel: 'M', color: { dark: '#0d1b2f', light: '#ffffff' } })
      .then((url) => active && setResult({ address, src: url }))
      .catch(() => active && setResult({ address, src: null }))
    return () => {
      active = false
    }
  }, [address])

  if (result.address !== address) return <div className="skeleton size-56 sm:size-64" />
  if (!result.src) return <p className="max-w-56 p-6 text-sm text-danger">Could not generate the QR code. Copy the address instead.</p>
  return <img src={result.src} alt={`QR code for wallet address ${address}`} className="size-56 rounded-xl sm:size-64" />
}

export function ReceiveView() {
  const { address, isConnected } = useAccount()
  const [copied, setCopied] = useState(false)

  if (!isConnected || !address) return <ConnectPrompt title="Receive USDC" />

  const copy = async () => {
    if (await copyText(address)) {
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } else {
      toast.error('Could not copy. Select the address and copy it manually.')
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="display text-3xl font-bold text-ink">Receive USDC</h1>
        <p className="mt-1 text-sm text-muted">Share your address or QR code to get paid on Arc Mainnet.</p>
      </div>

      <section className="glass flex flex-col items-center rounded-3xl p-6">
        <div className="rounded-2xl bg-white p-2 shadow-sm">
          <AddressQr address={address} />
        </div>

        <p className="mono mt-5 w-full break-all rounded-xl p-3.5 text-center text-sm text-ink inner" data-testid="wallet-address">
          {address}
        </p>

        <button
          onClick={() => void copy()}
          className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent text-sm font-semibold text-on-accent transition-transform hover:opacity-90 active:scale-[0.98]"
        >
          {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
          {copied ? 'Address copied' : 'Copy address'}
        </button>
      </section>

      <section
        className="flex items-start gap-3 rounded-2xl p-4"
        style={{ background: 'var(--warning-bg)', border: '1px solid var(--border)' }}
      >
        <AlertTriangle className="mt-0.5 size-5 shrink-0 text-warning" />
        <p className="text-pretty text-sm text-ink-2">
          Only send <strong>USDC on Arc Mainnet</strong> to this address. Tokens sent from another network, or other tokens, may be lost permanently.
        </p>
      </section>

      <section className="glass rounded-3xl p-5">
        <h2 className="display text-lg font-bold text-ink">How to receive</h2>
        <ol className="mt-3 space-y-3 text-sm text-muted">
          {[
            'Share this address or let the sender scan the QR code.',
            'The sender must choose Arc Mainnet (chain 5042) and the USDC token.',
            'Funds arrive in seconds. The balance on Home and History update automatically.',
          ].map((step, i) => (
            <li key={step} className="flex gap-3">
              <span className="inner flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-ink">{i + 1}</span>
              <span className="pt-0.5 text-pretty">{step}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
