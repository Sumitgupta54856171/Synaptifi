import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  scanMultiTransactionMatches,
  applyMultiTransactionMatch,
  fetchExceptions,
  fetchLedger,
} from '../services/api'
import type { MultiMatchScanResponse, Invoice, BankLedger } from '../types'
import { toast } from '@/components/ui/sonner'

export const SPLIT_RECONCILIATION_QUERY_KEYS = {
  all: ['splitReconciliation'] as const,
  exceptions: ['splitReconciliation', 'exceptions'] as const,
  unmatchedLedger: ['splitReconciliation', 'unmatchedLedger'] as const,
}

export function useSplitExceptions() {
  return useQuery<Invoice[]>({
    queryKey: SPLIT_RECONCILIATION_QUERY_KEYS.exceptions,
    queryFn: () => fetchExceptions(),
    staleTime: 1000 * 30,
  })
}

export function useSplitUnmatchedLedger() {
  return useQuery<BankLedger[]>({
    queryKey: SPLIT_RECONCILIATION_QUERY_KEYS.unmatchedLedger,
    queryFn: () => fetchLedger(false),
    staleTime: 1000 * 30,
  })
}

export function useScanSplitMatchesMutation() {
  return useMutation<MultiMatchScanResponse, Error>({
    mutationFn: () => scanMultiTransactionMatches(),
    onError: (err) => {
      toast.error('Scan Error', {
        description: err.message || 'Multi-transaction scan failed.',
      })
    },
  })
}

export function useApplySplitMatchMutation() {
  const queryClient = useQueryClient()
  return useMutation<
    { status: string; reconciled_amount: number },
    Error,
    { invoiceId: number; ledgerIds: number[]; userNote?: string }
  >({
    mutationFn: ({ invoiceId, ledgerIds, userNote }) =>
      applyMultiTransactionMatch(invoiceId, ledgerIds, userNote),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: SPLIT_RECONCILIATION_QUERY_KEYS.all })
      toast.success('Split Reconciliation Applied', {
        description: `Combined transactions totaling $${res.reconciled_amount.toFixed(2)}.`,
      })
    },
    onError: (err) => {
      toast.error('Reconciliation Failed', {
        description: err.message || 'Failed to apply multi-transaction match.',
      })
    },
  })
}
