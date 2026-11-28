import { defineChain } from 'viem'
import { getUsdc, requireChain } from '@/onchain-facts'
import { usdcDecimalsFor } from '@/onchain-money'

/** Arc Mainnet. Every value comes from the generated onchain facts registry. */
export const ARC_CHAIN_ID = 5042 as const

const fact = requireChain(ARC_CHAIN_ID)
const usdcFact = getUsdc(ARC_CHAIN_ID)

if (!usdcFact) {
  throw new Error('USDC is missing for Arc Mainnet in the onchain facts registry')
}

export const ARC_RPC_URL = fact.rpcUrls[0]
export const ARC_EXPLORER_URL = fact.explorerBase
export const USDC_ADDRESS = usdcFact.address as `0x${string}`
export const USDC_DECIMALS_ARC = usdcDecimalsFor(ARC_CHAIN_ID)

export const arcMainnet = defineChain({
  id: ARC_CHAIN_ID,
  name: 'Arc Mainnet',
  nativeCurrency: {
    name: fact.nativeCurrency.symbol,
    symbol: fact.nativeCurrency.symbol,
    decimals: fact.nativeCurrency.decimals,
  },
  rpcUrls: { default: { http: [ARC_RPC_URL] } },
  blockExplorers: { default: { name: 'Arc Explorer', url: ARC_EXPLORER_URL } },
})
