import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  scanPartialMatches,
  fetchPartialMatchingStats,
  acceptPartialMatch,
  rejectPartialMatch,
  sendRemainderNotice,
  approvePartialInvoiceComplete,
  fetchPartialSettings,
  updatePartialSettings,
  autoApproveQualifiedPartials,
} from '../services/api'
import type { PartialSettingsUpdateRequest } from '../types'
import { toast } from '@/components/ui/sonner'

export const PARTIAL_MATCH_KEYS = {
  all: ['partialMatching'] as const,
  data: ['partialMatching', 'data'] as const,
  settings: ['partialMatching', 'settings'] as const,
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

export function useApprovePartialCompleteMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ invoiceId, notes }: { invoiceId: number; notes?: string }) => {
      return approvePartialInvoiceComplete(invoiceId, notes)
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: PARTIAL_MATCH_KEYS.all })
      toast.success(`Invoice #${res.invoice_number} Approved as Complete!`, {
        description: res.message || 'Invoice marked as paid and settled in full.',
      })
    },
    onError: (err: any) => {
      toast.error('Approval Failed', {
        description: err.message || 'Failed to approve invoice as complete.',
      })
    },
  })
}

export function usePartialSettings() {
  return useQuery({
    queryKey: PARTIAL_MATCH_KEYS.settings,
    queryFn: fetchPartialSettings,
    staleTime: 1000 * 60 * 5,
  })
}

export function useUpdatePartialSettingsMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: PartialSettingsUpdateRequest) => updatePartialSettings(payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: PARTIAL_MATCH_KEYS.settings })
      toast.success('Partial Limits Updated', {
        description: res.message || 'Shortfall policy saved successfully.',
      })
    },
    onError: (err: any) => {
      toast.error('Failed to Save Limits', {
        description: err.message || 'Could not update partial shortfall settings.',
      })
    },
  })
}

export function useAutoApproveQualifiedPartialsMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: autoApproveQualifiedPartials,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: PARTIAL_MATCH_KEYS.all })
      if (res.auto_approved_count > 0) {
        toast.success('Auto-Approval Complete', {
          description: `${res.auto_approved_count} partial invoice(s) settled as complete.`,
        })
      } else {
        toast.info('No Invoices Qualified', {
          description: res.message || 'No active partial invoices met the configured threshold.',
        })
      }
    },
    onError: (err: any) => {
      toast.error('Auto-Approval Error', {
        description: err.message || 'Failed to run auto-approval for qualified partials.',
      })
    },
  })
}
