import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  fetchTaxInvoices,
  fetchTaxStats,
  applyInvoiceTax,
  removeInvoiceTax,
} from '../services/taxApi'
import type { InvoiceTaxItem, TaxSystemStats, ApplyTaxRequest } from '../types'
import { toast } from '@/components/ui/sonner'

export function useTaxInvoicesQuery(limit: number = 5000) {
  return useQuery<InvoiceTaxItem[]>({
    queryKey: ['taxInvoices', limit],
    queryFn: () => fetchTaxInvoices({ limit }),
  })
}

export function useTaxStatsQuery() {
  return useQuery<TaxSystemStats>({
    queryKey: ['taxStats'],
    queryFn: () => fetchTaxStats(),
  })
}

export function useApplyInvoiceTaxMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ invoiceId, payload }: { invoiceId: number; payload: ApplyTaxRequest }) =>
      applyInvoiceTax(invoiceId, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['taxInvoices'] })
      queryClient.invalidateQueries({ queryKey: ['taxStats'] })
      toast.success(`Tax details successfully applied to invoice #${variables.invoiceId}!`)
    },
    onError: (err: any) => {
      toast.error(err?.message || 'Failed to apply tax details')
    },
  })
}

export function useRemoveInvoiceTaxMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (invoiceId: number) => removeInvoiceTax(invoiceId),
    onSuccess: (_, invoiceId) => {
      queryClient.invalidateQueries({ queryKey: ['taxInvoices'] })
      queryClient.invalidateQueries({ queryKey: ['taxStats'] })
      toast.success(`Tax removed from invoice #${invoiceId}. Reverted to standard invoice.`)
    },
    onError: (err: any) => {
      toast.error(err?.message || 'Failed to remove tax')
    },
  })
}
