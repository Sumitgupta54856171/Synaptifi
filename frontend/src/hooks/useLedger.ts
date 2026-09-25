import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { fetchLedger, fetchLedgerSummary, createLedgerEntry } from '../services/api'
import { toast } from '@/components/ui/sonner'

export const LEDGER_QUERY_KEYS = {
  all: ['ledger'] as const,
  list: (filterMatched?: string) => ['ledger', 'list', filterMatched || 'all'] as const,
  summary: ['ledger', 'summary'] as const,
}

export function useLedger(filterMatched: 'all' | 'unmatched' | 'matched' = 'all') {
  const isMatchedParam =
    filterMatched === 'all'
      ? undefined
      : filterMatched === 'matched'
      ? true
      : false

  return useQuery({
    queryKey: LEDGER_QUERY_KEYS.list(filterMatched),
    queryFn: () => fetchLedger(isMatchedParam, 5000),
    staleTime: 1000 * 30,
  })
}

export function useLedgerSummary() {
  return useQuery({
    queryKey: LEDGER_QUERY_KEYS.summary,
    queryFn: fetchLedgerSummary,
    staleTime: 1000 * 30,
  })
}

export function useCreateLedgerEntry() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createLedgerEntry,
    onSuccess: (newEntry) => {
      queryClient.invalidateQueries({ queryKey: LEDGER_QUERY_KEYS.all })
      toast.success('Deposit Recorded', {
        description: `Recorded Bank Transaction #${newEntry.id} for $${newEntry.received_amount.toFixed(2)}!`,
      })
    },
    onError: (err: any) => {
      toast.error('Record Failed', {
        description: err.message || 'Failed to record bank transaction.',
      })
    },
  })
}
