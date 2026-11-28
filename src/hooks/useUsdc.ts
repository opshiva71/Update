import { useAccount, useBalance, useReadContract } from 'wagmi'
import { erc20Abi } from 'viem'
import { Amount } from '@/onchain-money'
import { ARC_CHAIN_ID, USDC_ADDRESS, USDC_DECIMALS_ARC } from '@/lib/chain'

const REFRESH_MS = 15_000

/**
 * USDC balance on Arc Mainnet, read from the ERC-20 view (6 decimals).
 * The gas balance is the same pool of funds in its 18-decimal view; it is
 * exposed only for fee checks and is never shown as a separate amount.
 */
export function useUsdcBalance() {
  const { address } = useAccount()

  const usdc = useReadContract({
    address: USDC_ADDRESS,
    abi: erc20Abi,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
    chainId: ARC_CHAIN_ID,
    query: { enabled: !!address, refetchInterval: REFRESH_MS },
  })

  const gas = useBalance({
    address,
    chainId: ARC_CHAIN_ID,
    query: { enabled: !!address, refetchInterval: REFRESH_MS },
  })

  return {
    balance: usdc.data !== undefined ? Amount.fromRaw(usdc.data, USDC_DECIMALS_ARC) : undefined,
    /** Gas-token view (18 decimals) of the same pool. */
    gasBalance: gas.data !== undefined ? Amount.fromRaw(gas.data.value, gas.data.decimals) : undefined,
    isLoading: usdc.isLoading,
    isError: usdc.isError,
    refetch: () => {
      void usdc.refetch()
      void gas.refetch()
    },
  }
}
