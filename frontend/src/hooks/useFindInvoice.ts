import { useQuery, useMutation } from '@tanstack/react-query'
import {
  queryAISearch,
  fetchSearchSuggestions,
} from '../services/api'
import type { AISearchQueryResponse } from '../types'
import { toast } from '@/components/ui/sonner'

export const FIND_INVOICE_QUERY_KEYS = {
  all: ['findInvoice'] as const,
  suggestions: ['findInvoice', 'suggestions'] as const,
}

export function useSearchSuggestions() {
  return useQuery<string[]>({
    queryKey: FIND_INVOICE_QUERY_KEYS.suggestions,
    queryFn: () => fetchSearchSuggestions(),
    staleTime: 1000 * 60 * 5,
  })
}

export function useAISearchMutation() {
  return useMutation<AISearchQueryResponse, Error, string>({
    mutationFn: (searchQuery) => queryAISearch(searchQuery),
    onSuccess: (resp) => {
      const invCount = resp.summary?.total_invoices || 0
      const txCount = resp.matched_transactions?.length || 0
      toast.success('Search Query Resolved', {
        description: `Found ${invCount} invoice(s) & ${txCount} bank ledger transaction(s).`,
      })
    },
    onError: (err) => {
      toast.error('Search Failed', {
        description: err.message || 'Failed to execute search. Please try again.',
      })
    },
  })
}
