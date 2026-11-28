# PayNova

> Built with Arc Studio - money-powered apps in minutes

This is the **project memory** - what Arc Studio remembers about building this app. It helps future agents (or humans) understand and extend the project.

---

## What This App Does

PayNova: Send USDC and Receive USDC on Arc Mainnet (chain 5042) only. Dashboard, real transaction history, dark/light themes. No swap, bridge, escrow or invoices by design.

## Tech Stack

- Frontend: React 18, Vite, TypeScript, Tailwind CSS
- Web3: wagmi v2, viem v2, ConnectKit
- Contracts: Solidity 0.8.28 + Foundry. Sources in `contracts/`, unit tests in `contracts/test/*.t.sol`. Build with `bun run contracts:build` (`forge build`), test with `bun run contracts:test` (`forge test`).
- Wallet: injected (MetaMask, etc.) plus WalletConnect when `VITE_WALLETCONNECT_PROJECT_ID` is set
- Chain: Arc Mainnet (Chain ID: 5042), defined in `src/lib/chain.ts` from `@/onchain-facts`
- Token: USDC (6 decimals) (Address: 0x3600000000000000000000000000000000000000, Chain: Arc Mainnet)
- Toasts: Sonner

## Key Files

- `src/App.tsx` - Tab shell composition
- `src/components/` - Dashboard, SendView, ReceiveView, HistoryView, PaymentSheet
- `src/hooks/` - balance, fee estimate, send (confirmation-gated), activity scanner
- `src/lib/txStore.ts` - hashes of payments sent from this browser (status always read from chain)

## Notes

- RPC `eth_getLogs` is range-limited and rate-limited, so history scans 2000-block chunks and offers 'Search older activity'. The explorer API is not reachable from the browser.
- Native gas balance and ERC-20 USDC are one pool; only the ERC-20 view is displayed.
- `src/config.ts` - wagmi config (chains, connectors, transports)

## Share links

- Starter apps already ship `getShareBase`, `buildShareLink` and `installShareSync` in `src/lib/share.ts`; import them instead of rewriting them.
- Keep shareable state in the URL path or query, not in the `#fragment`.
- Never put a secret (private key, claim secret, seed phrase, session token, API key) in the URL path or query, encoded or not: every in-app path and query is mirrored to the visitor's studio.arc.io address bar and browser history and reaches servers. A bearer claim secret goes only in the `#fragment` appended to the share link (`` `${await buildShareLink('/claim')}#${secret}` ``) and is read from `location.hash` on load. A link to the app's own share URL shown inside the app must be copy-only or open in a new tab with `target="_blank" rel="noopener noreferrer"`.
- Build every link a user copies or sends with `buildShareLink()` from `src/lib/share.ts`.
- Keep the `installShareSync()` call in `src/main.tsx` when editing it; it keeps the Studio address bar in step with in-app navigation.
- Navigate inside the app with relative links.

## To Run

```bash
bun install
bun run dev
```
