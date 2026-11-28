# PayNova

A simple payment app for sending and receiving USDC on Arc Mainnet, with a dashboard, real transaction history, and light and dark themes.

Built with [Arc Studio](https://studio.arc.io)

## Features

- Connect MetaMask or another EVM wallet (WalletConnect for mobile wallets when configured)
- Clear wrong-network warning with one-tap switch to Arc Mainnet
- Send USDC with address and amount checks, balance and network fee checks, and a confirmation step before signing
- Receive USDC with a QR code and copy-address button
- Dashboard with live USDC balance and recent transactions
- History with amount, counterparty, date, status, and explorer links; filter by sent or received, export to CSV, and transfers found are remembered in this browser so history grows over time

## Tech stack

React, Vite, TypeScript, Tailwind CSS, wagmi, viem, ConnectKit

## Development

Prerequisites: [Bun](https://bun.sh)

```bash
bun install
bun run dev
```

Other scripts: `bun run typecheck`, `bun run lint`, `bun run check` (lint and typecheck).

### Environment variables

- `VITE_WALLETCONNECT_PROJECT_ID`: optional. A project ID from cloud.walletconnect.com that turns on WalletConnect for mobile wallets. Without it, browser wallets such as MetaMask still work.

## Network

Arc Mainnet only (chain ID 5042). Transactions use real USDC and cannot be reversed. Review and test the app yourself before relying on it.
