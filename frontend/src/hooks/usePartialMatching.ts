import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  scanPartialMatches,
  fetchPartialMatchingStats,
  acceptPartialMatch,
  rejectPartialMatch,
  sendRemainderNotice,
} from '../services/api'
import { toast } from '@/components/ui/sonner'

export const PARTIAL_MATCH_KEYS = {
  all: ['partialMatching'] as const,
  data: ['partialMatching', 'data'] as const,
}

export function usePartialMatchingData() {
  return useQuery({
    queryKey: PARTIAL_MATCH_KEYS.data,
    queryFn: async () => {
      const [scanRes, statsRes] = await Promise.all([
        scanPartialMatches(),
        fetchPartialMatchingStats(),
      ])
      return {
        candidates: scanRes.candidates,
        activeInvoices: scanRes.active_partial_invoices,
        stats: statsRes,
      }
    },
    staleTime: 1000 * 30,
  })
}

export function useAcceptPartialMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: acceptPartialMatch,
    onSuccess: (res, vars) => {
      queryClient.invalidateQueries({ queryKey: PARTIAL_MATCH_KEYS.all })
      const title = res.is_fully_paid
        ? `Invoice #${vars.invoice_id} is now FULLY PAID!`
        : `Partial match accepted for Invoice #${vars.invoice_id}`
      const desc = res.is_fully_paid
        ? 'Full balance settled. Reminders marked completed.'
        : `Credited $${vars.ledger_id}. Outstanding remainder: $${res.remaining_balance.toFixed(2)}.`
      toast.success(title, { description: desc })
    },
    onError: (err: any) => {
      toast.error('Reconciliation Error', { description: err.message || 'Failed to accept partial match.' })
    },
  })
}

export function useRejectPartialMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: rejectPartialMatch,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PARTIAL_MATCH_KEYS.all })
      toast.info('Partial Match Rejected', {
        description: 'Candidate correlation rejected. Bank transaction remains available in ledger.',
      })
    },
    onError: (err: any) => {
      toast.error('Rejection Failed', { description: err.message || 'Failed to reject partial match.' })
    },
  })
}

export function useSendRemainderNoticeMutation() {
  return useMutation({
    mutationFn: async ({ invoiceId, message }: { invoiceId: number; message?: string }) => {
      return sendRemainderNotice(invoiceId, message)
    },
    onSuccess: (res) => {
      toast.success('Remainder Notice Dispatched', {
        description: res.message || 'Sent reminder notice to vendor.',
      })
    },
    onError: (err: any) => {
      toast.error('Notice Failed', { description: err.message || 'Failed to send remainder notice.' })
    },
  })
}
