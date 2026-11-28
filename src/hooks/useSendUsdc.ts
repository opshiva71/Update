import { useCallback, useEffect, useRef, useState } from 'react'
import { useAccount, usePublicClient, useWriteContract } from 'wagmi'
import { useQueryClient } from '@tanstack/react-query'
import { erc20Abi } from 'viem'
import { ARC_CHAIN_ID, USDC_ADDRESS } from '@/lib/chain'
import { describeError, isUserRejection } from '@/lib/format'
import { addSubmittedTx } from '@/lib/txStore'

export type SendPhase = 'idle' | 'signing' | 'confirming' | 'success' | 'failed'

export interface SendState {
  phase: SendPhase
  hash?: `0x${string}`
  /** Plain-language message for a failed or cancelled attempt. */
  message?: string
  /** True once confirmation is taking longer than usual. */
  slow: boolean
}

const IDLE: SendState = { phase: 'idle', slow: false }
const WAIT_MS = 60_000

/**
 * Real ERC-20 transfer. Success is reported only after a mined receipt with
 * status "success". A single in-flight lock prevents duplicate submissions.
 */
export function useSendUsdc() {
  const { address } = useAccount()
  const client = usePublicClient({ chainId: ARC_CHAIN_ID })
  const { writeContractAsync } = useWriteContract()
  const queryClient = useQueryClient()
  const [state, setState] = useState<SendState>(IDLE)
  const lock = useRef(false)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const set = useCallback((next: SendState) => {
    if (mounted.current) setState(next)
  }, [])

  const send = useCallback(
    async (to: `0x${string}`, amountRaw: bigint) => {
      if (lock.current || !address || !client) return
      lock.current = true
      set({ phase: 'signing', slow: false })

      let hash: `0x${string}`
      try {
        hash = await writeContractAsync({
          address: USDC_ADDRESS,
          abi: erc20Abi,
          functionName: 'transfer',
          args: [to, amountRaw],
          chainId: ARC_CHAIN_ID,
        })
      } catch (error) {
        set({
          phase: isUserRejection(error) ? 'idle' : 'failed',
          message: describeError(error),
          slow: false,
        })
        lock.current = false
        return
      }

      addSubmittedTx({
        hash,
        from: address,
        to,
        amount: amountRaw.toString(),
        submittedAt: Math.floor(Date.now() / 1000),
        chainId: ARC_CHAIN_ID,
      })
      set({ phase: 'confirming', hash, slow: false })

      try {
        // Keep waiting until the transaction is mined; surface a hint if it is slow.
        for (;;) {
          try {
            const receipt = await client.waitForTransactionReceipt({ hash, timeout: WAIT_MS, confirmations: 1 })
            if (receipt.status === 'success') {
              set({ phase: 'success', hash, slow: false })
            } else {
              set({ phase: 'failed', hash, message: 'The transaction was mined but reverted. No USDC moved.', slow: false })
            }
            break
          } catch (error) {
            const name = (error as { name?: string })?.name ?? ''
            if (!name.includes('Timeout')) throw error
            set({ phase: 'confirming', hash, slow: true })
          }
        }
      } catch (error) {
        set({
          phase: 'confirming',
          hash,
          slow: true,
          message: `${describeError(error)} Your transaction may still confirm: check the explorer.`,
        })
        lock.current = false
        return
      } finally {
        void queryClient.invalidateQueries()
      }
      lock.current = false
    },
    [address, client, set, writeContractAsync, queryClient],
  )

  const reset = useCallback(() => {
    if (lock.current) return
    setState(IDLE)
  }, [])

  return { state, send, reset, busy: state.phase === 'signing' || state.phase === 'confirming' }
}
