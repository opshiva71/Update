import { useAccount, usePublicClient } from 'wagmi'
import { useQuery } from '@tanstack/react-query'
import { erc20Abi } from 'viem'
import { Amount, gasTokenDecimalsFor } from '@/onchain-money'
import { ARC_CHAIN_ID, USDC_ADDRESS } from '@/lib/chain'

/** Estimated network fee for a USDC transfer, in the 18-decimal gas view, with a 25% safety margin. */
export function useFeeEstimate(to: `0x${string}` | undefined, amountRaw: bigint | undefined) {
  const { address } = useAccount()
  const client = usePublicClient({ chainId: ARC_CHAIN_ID })
  const enabled = !!client && !!address && !!to && amountRaw !== undefined && amountRaw > 0n

  return useQuery({
    queryKey: ['paynova-fee', address, to, amountRaw?.toString()],
    enabled,
    staleTime: 10_000,
    retry: 1,
    queryFn: async () => {
      if (!client || !address || !to || amountRaw === undefined) throw new Error('missing inputs')
      const [gas, fees] = await Promise.all([
        client.estimateContractGas({
          address: USDC_ADDRESS,
          abi: erc20Abi,
          functionName: 'transfer',
          args: [to, amountRaw],
          account: address,
        }),
        client.estimateFeesPerGas(),
      ])
      const perGas = fees.maxFeePerGas ?? fees.gasPrice
      if (perGas === undefined) throw new Error('no fee data')
      const fee = (gas * perGas * 125n) / 100n
      return Amount.fromRaw(fee, gasTokenDecimalsFor(ARC_CHAIN_ID))
    },
  })
}
