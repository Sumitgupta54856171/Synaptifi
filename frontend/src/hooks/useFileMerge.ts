import { useQuery, useMutation } from '@tanstack/react-query'
import {
  mergeFiles,
  importInvoicesBatch,
  importLedgerBatch,
  fetchBillingStatus,
} from '../services/api'
import type {
  MergeProcessResponse,
  ImportInvoiceBatchItem,
  ImportLedgerBatchItem,
  BillingStatusResponse,
} from '../types'
import { toast } from '@/components/ui/sonner'

export function useBillingStatusQuery() {
  return useQuery<BillingStatusResponse>({
    queryKey: ['billingStatus'],
    queryFn: () => fetchBillingStatus(),
    staleTime: 1000 * 60 * 5,
  })
}

export function useMergeFilesMutation() {
  return useMutation<MergeProcessResponse, Error, { files: File[]; mergeType: 'invoices' | 'bank_ledger' }>({
    mutationFn: ({ files, mergeType }) => mergeFiles(files, mergeType),
    onError: (err: any) => {
      toast.error('Merge Failed', {
        description: err?.message || 'Failed to merge files. Please verify file formats.',
      })
    },
  })
}

export function useImportInvoicesBatchMutation() {
  return useMutation({
    mutationFn: (payload: ImportInvoiceBatchItem[]) => importInvoicesBatch(payload),
    onError: (err: any) => {
      toast.error('Import Error', {
        description: err?.message || 'Database batch import failed.',
      })
    },
  })
}

export function useImportLedgerBatchMutation() {
  return useMutation({
    mutationFn: (payload: ImportLedgerBatchItem[]) => importLedgerBatch(payload),
    onError: (err: any) => {
      toast.error('Import Error', {
        description: err?.message || 'Database batch import failed.',
      })
    },
  })
}
