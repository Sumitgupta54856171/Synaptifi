import { useEffect, useRef, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { CANCEL_RUN, runNotice } from '../services/reconciliationRun'
import {
  fetchStats,
  fetchExceptions,
  fetchEmailStatus,
  auditDuplicateMatches,
  resolveDuplicateMatches,
  runReconciliation,
  resolveException,
  acceptExceptionPartialMatch,
  sendVendorEmail,
  generateVendorDraftEmail,
} from '../services/api'
import type {
  DashboardStats,
  EmailConfigStatus,
  Invoice,
  ReconciliationAuditReport,
  ReconciliationResponse,
  RunReconciliationOptions,
  ResolveDuplicateMatchesResponse,
} from '../types'
import { toast } from '@/components/ui/sonner'

export const RECONCILIATION_QUERY_KEYS = {
  all: ['reconciliation'] as const,
  stats: ['reconciliation', 'stats'] as const,
  exceptions: ['reconciliation', 'exceptions'] as const,
  emailConfig: ['reconciliation', 'emailConfig'] as const,
  duplicateAudit: ['reconciliation', 'duplicateAudit'] as const,
}

export function useReconciliationStats() {
  return useQuery<DashboardStats>({
    queryKey: RECONCILIATION_QUERY_KEYS.stats,
    queryFn: () => fetchStats(),
    staleTime: 1000 * 30,
  })
}

export function useReconciliationExceptions() {
  return useQuery<Invoice[]>({
    queryKey: RECONCILIATION_QUERY_KEYS.exceptions,
    queryFn: () => fetchExceptions(),
    staleTime: 1000 * 30,
  })
}

export function useEmailConfig() {
  return useQuery<EmailConfigStatus>({
    queryKey: RECONCILIATION_QUERY_KEYS.emailConfig,
    queryFn: () => fetchEmailStatus(),
    staleTime: 1000 * 60,
  })
}

export function useDuplicateAudit() {
  return useQuery<ReconciliationAuditReport>({
    queryKey: RECONCILIATION_QUERY_KEYS.duplicateAudit,
    queryFn: () => auditDuplicateMatches(),
    staleTime: 1000 * 30,
  })
}

export function useRunReconciliationMutation() {
  const queryClient = useQueryClient()
  const controller = useRef<AbortController | null>(null)
  const [phase, setPhase] = useState('')
  const [cancelling, setCancelling] = useState(false)
  useEffect(() => () => controller.current?.abort(), [])

  const mutation = useMutation<ReconciliationResponse, Error, RunReconciliationOptions | undefined>({
    // A submission may save results. Never automatically replay it after a disconnect.
    retry: false,
    networkMode: 'always',
    mutationFn: (opts) => {
      controller.current = new AbortController()
      return runReconciliation(opts, setPhase, controller.current.signal)
    },
    onSuccess: (result) => {
      if (result.preview) {
        toast.success('Preview ready', { description: 'No invoice or payment changes were saved.' })
        return
      }
      for (const key of ['reconciliation', 'ledger', 'invoices', 'dashboard', 'partialMatching', 'splitReconciliation']) {
        queryClient.invalidateQueries({ queryKey: [key] })
      }
      toast.success('AI Reconciliation Engine Completed', {
        description: `Auto-paid: ${result.reconciled_paid_count} | Partial: ${result.partial_count} | Flagged for review: ${result.flagged_exception_count} | Processed: ${result.total_processed}`,
      })
    },
    onError: (err) => {
      if (err.name === 'AbortError') return
      const notice = runNotice(err)
      const show = notice.type === 'info' ? toast.info : toast.error
      show(notice.message, { description: notice.subMessage })
    },
    onSettled: () => {
      controller.current = null
      setCancelling(false)
      setPhase('')
    },
  })

  function cancel() {
    if (!phase || !controller.current || controller.current.signal.aborted) return
    setCancelling(true)
    controller.current.abort(CANCEL_RUN)
  }

  return { ...mutation, phase, cancelling, cancel }
}

export function useResolveDuplicatesMutation() {
  const queryClient = useQueryClient()
  return useMutation<ResolveDuplicateMatchesResponse, Error>({
    mutationFn: () => resolveDuplicateMatches(),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: RECONCILIATION_QUERY_KEYS.all })
      toast.success('Duplicate Matches Resolved', {
        description: `Resolved ${res.resolved_count} duplicate match(es). Primary invoices retained as paid; unlinked duplicates flagged for review.`,
      })
    },
    onError: (err) => {
      toast.error('Duplicate Resolution Failed', {
        description: err.message || 'Failed to resolve duplicate matches',
      })
    },
  })
}

export function useResolveExceptionMutation() {
  const queryClient = useQueryClient()
  return useMutation<
    any,
    Error,
    { invoiceId: number; action: 'paid' | 'rejected'; resolutionNotes: string }
  >({
    mutationFn: ({ invoiceId, action, resolutionNotes }) =>
      resolveException(invoiceId, action, resolutionNotes),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: RECONCILIATION_QUERY_KEYS.all })
      toast.success(`Invoice #${vars.invoiceId} Resolved`, {
        description: `Marked as ${vars.action.toUpperCase()}${vars.resolutionNotes ? ` • ${vars.resolutionNotes}` : ''}`,
      })
    },
    onError: (err, vars) => {
      toast.error('Resolution Failed', {
        description: err.message || `Failed to resolve Invoice #${vars.invoiceId}`,
      })
    },
  })
}

export function useAcceptPartialMatchMutation() {
  const queryClient = useQueryClient()
  return useMutation<
    { status: string; total_amount: number; already_paid: number; remaining_balance: number },
    Error,
    { invoiceId: number; notes?: string }
  >({
    mutationFn: ({ invoiceId, notes }) => acceptExceptionPartialMatch(invoiceId, notes),
    onSuccess: (res, vars) => {
      queryClient.invalidateQueries({ queryKey: RECONCILIATION_QUERY_KEYS.all })
      toast.success(`Partial Match Accepted for Invoice #${vars.invoiceId}`, {
        description: `Credited $${res.already_paid.toFixed(2)}. Outstanding remainder: $${res.remaining_balance.toFixed(2)}.`,
      })
    },
    onError: (err, vars) => {
      toast.error('Partial Match Failed', {
        description: err.message || `Failed to accept partial match for Invoice #${vars.invoiceId}`,
      })
    },
  })
}

export function useSendVendorEmailMutation() {
  const queryClient = useQueryClient()
  return useMutation<
    { status: string; message: string; vendor_email: string; is_real_email?: boolean },
    Error,
    { invoiceId: number; vendorEmail: string; emailContent: string }
  >({
    mutationFn: ({ invoiceId, vendorEmail, emailContent }) =>
      sendVendorEmail(invoiceId, { vendor_email: vendorEmail, email_content: emailContent }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: RECONCILIATION_QUERY_KEYS.all })
      toast.success('Vendor Inquiry Dispatched', {
        description: `${res.message} • ${res.vendor_email}`,
      })
    },
    onError: (err) => {
      toast.error('Email Dispatch Failed', {
        description: err.message || 'Failed to dispatch email',
      })
    },
  })
}

export function useGenerateVendorDraftEmailMutation() {
  return useMutation<
    { draft_email_content: string; vendor_email: string },
    Error,
    number
  >({
    mutationFn: (invoiceId) => generateVendorDraftEmail(invoiceId),
  })
}
