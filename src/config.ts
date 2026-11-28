/**
 * wagmi configuration: Arc Mainnet only.
 * Built with Arc Studio — https://studio.arc.io
 */

import { http, createConfig } from 'wagmi'
import { injected, walletConnect } from 'wagmi/connectors'
import { registerChain } from './tracing'
import { ARC_RPC_URL, arcMainnet } from './lib/chain'

registerChain(arcMainnet.id, ARC_RPC_URL)

/** WalletConnect needs a real project ID from cloud.walletconnect.com. Without one the connector is left out. */
export const WALLETCONNECT_PROJECT_ID = (import.meta.env.VITE_WALLETCONNECT_PROJECT_ID as string | undefined)?.trim() || ''

export const config = createConfig({
  chains: [arcMainnet],
  connectors: [
    injected(),
    ...(WALLETCONNECT_PROJECT_ID
      ? [
          walletConnect({
            projectId: WALLETCONNECT_PROJECT_ID,
            showQrModal: false,
            metadata: {
              name: 'PayNova',
              description: 'Send and receive USDC on Arc Mainnet',
              url: window.location.origin,
              icons: [],
            },
          }),
        ]
      : []),
  ],
  transports: {
    [arcMainnet.id]: http(ARC_RPC_URL, { batch: true }),
  },
})
