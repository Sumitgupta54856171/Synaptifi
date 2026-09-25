import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  fetchAlertIssues,
  sendAlertReport,
  escalate48hIssue,
  resolveAlertIssue,
} from '../services/api'
import type { AlertIssueListResponse } from '../types'
import { toast } from '@/components/ui/sonner'

export function useAlertIssuesQuery(includeResolved: boolean = true) {
  return useQuery<AlertIssueListResponse>({
    queryKey: ['alertIssues', includeResolved],
    queryFn: () => fetchAlertIssues(includeResolved),
  })
}

export function useEscalate48hMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ invoiceId, userEmail }: { invoiceId: number; userEmail?: string }) =>
      escalate48hIssue(invoiceId, userEmail),
    onSuccess: (res, variables) => {
      queryClient.invalidateQueries({ queryKey: ['alertIssues'] })
      toast.success('48-Hour Escalation Dispatched', {
        description: `Follow-up notification sent to ${res.recipient_email} for Invoice ${res.invoice_id ? ('INV-' + String(res.invoice_id).padStart(4, '0')) : variables.invoiceId}.`,
      })
    },
    onError: (err: any) => {
      toast.error('Escalation Failed', { description: err.message || 'Failed to escalate' })
    },
  })
}

export function useSendAlertReportMutation() {
  return useMutation({
    mutationFn: (payload: { recipient_email: string; include_resolved: boolean }) =>
      sendAlertReport(payload),
    onSuccess: (res) => {
      toast.success('Executive Report Dispatched', {
        description: `CSV file (${res.csv_filename}) and issue summary delivered to ${res.recipient_email}.`,
      })
    },
    onError: (err: any) => {
      toast.error('Dispatch Failed', { description: err.message || 'Failed to send CSV report' })
    },
  })
}

export function useResolveAlertIssueMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      invoiceId,
      action,
      notes,
    }: {
      invoiceId: number
      action: 'paid' | 'rejected'
      notes?: string
    }) => resolveAlertIssue(invoiceId, action, notes),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['alertIssues'] })
      toast.success('Issue Resolved', {
        description: `Invoice ${variables.invoiceId} status updated to ${variables.action.toUpperCase()}.`,
      })
    },
    onError: (err: any) => {
      toast.error('Resolution Error', { description: err.message || 'Resolution failed' })
    },
  })
}
