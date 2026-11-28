import type { ReactNode } from 'react'
import { ArrowDownLeft, History, Home, Moon, Send, Sun } from 'lucide-react'
import { useAccount } from 'wagmi'
import { useTheme } from '@/lib/theme'
import { ARC_CHAIN_ID } from '@/lib/chain'
import { WalletButton } from './WalletButton'
import { NetworkBanner } from './NetworkBanner'

export type Tab = 'home' | 'send' | 'receive' | 'history'

const NAV: { id: Tab; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'send', label: 'Send', icon: Send },
  { id: 'receive', label: 'Receive', icon: ArrowDownLeft },
  { id: 'history', label: 'History', icon: History },
]

function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex size-9 items-center justify-center rounded-xl bg-accent text-on-accent">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
          <path d="M5 19V5l14 14V5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <span className="display text-xl font-bold text-ink">PayNova</span>
    </div>
  )
}

export function NetworkPill() {
  const { isConnected, chainId } = useAccount()
  const wrong = isConnected && chainId !== ARC_CHAIN_ID
  const label = !isConnected ? 'Not connected' : wrong ? 'Wrong network' : 'Arc Mainnet'
  const color = !isConnected ? 'var(--subtle)' : wrong ? 'var(--warning)' : 'var(--success)'
  return (
    <span className="inner inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold text-ink-2">
      <span className="size-2 rounded-full" style={{ background: color }} />
      {label}
    </span>
  )
}

function ThemeToggle() {
  const { theme, toggle } = useTheme()
  return (
    <button
      onClick={toggle}
      aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
      className="inner inline-flex size-11 items-center justify-center rounded-xl text-ink transition-transform hover:bg-surface-strong active:scale-95"
    >
      {theme === 'dark' ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
    </button>
  )
}

interface ShellProps {
  tab: Tab
  onTab: (tab: Tab) => void
  children: ReactNode
}

export function Shell({ tab, onTab, children }: ShellProps) {
  return (
    <div className="app-bg lg:flex">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col justify-between border-r border-line p-6 lg:flex">
        <div className="space-y-10">
          <Logo />
          <nav className="space-y-1.5" aria-label="Main">
            {NAV.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => onTab(id)}
                aria-current={tab === id ? 'page' : undefined}
                className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 text-sm font-semibold transition-colors ${
                  tab === id ? 'bg-accent text-on-accent' : 'text-muted hover:bg-surface-strong hover:text-ink'
                }`}
              >
                <Icon className="size-[18px]" />
                {label}
              </button>
            ))}
          </nav>
        </div>
        <p className="text-pretty text-xs text-subtle">USDC payments on Arc Mainnet. Transactions are final and cannot be reversed.</p>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-line px-4 py-3 backdrop-blur-xl lg:px-8" style={{ background: 'var(--surface)' }}>
          <div className="lg:hidden">
            <Logo />
          </div>
          <div className="hidden lg:block">
            <NetworkPill />
          </div>
          <div className="flex items-center gap-2">
            <div className="lg:hidden">
              <NetworkPill />
            </div>
            <ThemeToggle />
            <div className="hidden sm:block">
              <WalletButton />
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-2xl flex-1 space-y-4 px-4 pb-32 pt-5 lg:px-8 lg:pb-12 lg:pt-8">
          <div className="sm:hidden">
            <WalletButton />
          </div>
          <NetworkBanner />
          {children}
        </main>
      </div>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line backdrop-blur-xl lg:hidden"
        style={{ background: 'var(--surface-strong)', paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="mx-auto grid max-w-md grid-cols-4 px-2 py-1.5">
          {NAV.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => onTab(id)}
              aria-current={tab === id ? 'page' : undefined}
              className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-semibold transition-colors ${
                tab === id ? 'text-ink' : 'text-subtle'
              }`}
            >
              <span className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${tab === id ? 'bg-accent text-on-accent' : ''}`}>
                <Icon className="size-[18px]" />
              </span>
              {label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  )
}
