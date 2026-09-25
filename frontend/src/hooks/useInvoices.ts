import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  fetchInvoices,
  createInvoice,
  resolveException,
  acceptExceptionPartialMatch,
  processPaymentTermsReminders,
  sendInvoiceOverdueReminders,
} from '../services/api'
import { toast } from '@/components/ui/sonner'

export const INVOICE_QUERY_KEYS = {
  all: ['invoices'] as const,
  list: (statusFilter?: string) => ['invoices', 'list', statusFilter || 'all'] as const,
}

export function useInvoices(statusFilter: string = 'all') {
  return useQuery({
    queryKey: INVOICE_QUERY_KEYS.list(statusFilter),
    queryFn: () => fetchInvoices(statusFilter, 5000),
    staleTime: 1000 * 30,
  })
}

export function useCreateInvoice() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createInvoice,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: INVOICE_QUERY_KEYS.all })
      toast.success('Invoice Created', {
        description: `Successfully added #${data.id} (${data.vendor_name}) for $${data.amount.toFixed(2)}.`,
      })
    },
    onError: (err: any) => {
      toast.error('Failed to create invoice', {
        description: err.message || 'Please check the entered values.',
      })
    },
  })
}

export function useResolveException() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      invoiceId,
      action,
      notes,
    }: {
      invoiceId: number
      action: 'paid' | 'rejected'
      notes?: string
    }) => {
      return resolveException(invoiceId, action, notes || `Manually resolved as ${action.toUpperCase()} by human review.`)
    },
    onSuccess: (_, { invoiceId, action }) => {
      queryClient.invalidateQueries({ queryKey: INVOICE_QUERY_KEYS.all })
      toast.success(`Invoice ${action === 'paid' ? 'Approved' : 'Rejected'}`, {
        description: `Invoice #${invoiceId} marked as ${action.toUpperCase()}.`,
      })
    },
    onError: (err: any) => {
      toast.error('Resolution Failed', { description: err.message || 'Failed to resolve invoice.' })
    },
  })
}

export function useAcceptPartialMatch() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ invoiceId, notes }: { invoiceId: number; notes?: string }) => {
      return acceptExceptionPartialMatch(invoiceId, notes || 'Accepted partial match from Invoices Page')
    },
    onSuccess: (res, { invoiceId }) => {
      queryClient.invalidateQueries({ queryKey: INVOICE_QUERY_KEYS.all })
      toast.success('Partial Match Accepted', {
        description: `Invoice #${invoiceId} credited $${res.already_paid.toFixed(2)}. Remaining balance: $${res.remaining_balance.toFixed(2)}.`,
      })
    },
    onError: (err: any) => {
      toast.error('Partial Match Failed', { description: err.message || 'Failed to accept partial match' })
    },
  })
}

export function useProcessPaymentTerms() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: processPaymentTermsReminders,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: INVOICE_QUERY_KEYS.all })
      toast.success('Payment Terms Scan Complete', {
        description: `Evaluated ${res.processed_count} invoice(s). Dispatched ${res.reminders_dispatched} reminder notice(s).`,
      })
    },
    onError: (err: any) => {
      toast.error('Payment Terms Scan Failed', { description: err.message || 'Failed to process payment terms scan.' })
    },
  })
}

export function useSendInvoiceReminders() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (invoiceId: number) => {
      return sendInvoiceOverdueReminders(invoiceId)
    },
    onSuccess: (_, invoiceId) => {
      queryClient.invalidateQueries({ queryKey: INVOICE_QUERY_KEYS.all })
      toast.success('Overdue Notices Dispatched', {
        description: `Dispatched payment reminder email to user & vendor for Invoice #${invoiceId}.`,
      })
    },
    onError: (err: any) => {
      toast.error('Dispatch Failed', { description: err.message || 'Failed to send overdue reminders.' })
    },
  })
}
