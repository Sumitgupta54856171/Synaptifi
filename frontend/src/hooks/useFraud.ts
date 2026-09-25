import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  fetchFraudRecords,
  fetchVendors,
  uploadAndCheckFraudDocument,
  checkInvoicesForFraud,
  scanDbInvoicesForFraud,
  exportCleanInvoicesCSV,
  importCleanInvoices,
  resolveFraudRecord,
  createOrUpdateVendor,
} from '../services/fraudApi'
import type {
  FraudCheckBatchResponse,
  FraudEvaluatedInvoice,
  ImportCleanInvoicesResponse,
  Vendor,
  VendorCreate,
} from '../types'
import { toast } from 'sonner'

export function useFraudRecordsQuery(statusFilter?: string) {
  return useQuery<FraudEvaluatedInvoice[]>({
    queryKey: ['fraudRecords', statusFilter],
    queryFn: () => fetchFraudRecords(statusFilter),
    staleTime: 1000 * 30,
  })
}

export function useVendorsQuery() {
  return useQuery<Vendor[]>({
    queryKey: ['fraudVendors'],
    queryFn: () => fetchVendors(),
    staleTime: 1000 * 60,
  })
}

export function useUploadAndCheckFraudMutation() {
  const queryClient = useQueryClient()
  return useMutation<FraudCheckBatchResponse, Error, File>({
    mutationFn: (file: File) => uploadAndCheckFraudDocument(file),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['fraudRecords'] })
      toast.success(res.message)
    },
    onError: (err: any) => {
      toast.error(err?.message || 'Fraud analysis failed on uploaded document.')
    },
  })
}

export function useCheckInvoicesMutation() {
  const queryClient = useQueryClient()
  return useMutation<FraudCheckBatchResponse, Error, any[]>({
    mutationFn: (invoices: any[]) => checkInvoicesForFraud(invoices),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['fraudRecords'] })
      toast.success(`Demo Attack Vectors evaluated: ${res.message}`)
    },
    onError: (err: any) => {
      toast.error(err?.message || 'Failed running demo attack vectors.')
    },
  })
}

export function useScanDbInvoicesMutation() {
  const queryClient = useQueryClient()
  return useMutation<FraudCheckBatchResponse, Error, void>({
    mutationFn: () => scanDbInvoicesForFraud(),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['fraudRecords'] })
      toast.success(res.message)
    },
    onError: (err: any) => {
      toast.error(err?.message || 'Failed to scan database invoices.')
    },
  })
}

export function useExportCleanInvoicesMutation() {
  return useMutation<{ blob: Blob; filename: string }, Error, void>({
    mutationFn: () => exportCleanInvoicesCSV(),
    onSuccess: ({ blob, filename }) => {
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
      toast.success('Clean Invoices CSV downloaded! Contains only verified non-fraudulent invoices.')
    },
    onError: (err: any) => {
      toast.error(err?.message || 'Failed to download clean invoices CSV.')
    },
  })
}

export function useImportCleanInvoicesMutation() {
  const queryClient = useQueryClient()
  return useMutation<ImportCleanInvoicesResponse, Error, any[] | undefined>({
    mutationFn: (records?: any[]) => importCleanInvoices(records),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['fraudRecords'] })
      toast.success(res.message)
    },
    onError: (err: any) => {
      toast.error(err?.message || 'Failed to import clean invoices.')
    },
  })
}

export function useResolveFraudRecordMutation() {
  const queryClient = useQueryClient()
  return useMutation<
    { success: boolean; message: string; record: FraudEvaluatedInvoice },
    Error,
    { recordId: number; action: 'quarantine' | 'approve_clean' | 'dismiss'; notes?: string }
  >({
    mutationFn: ({ recordId, action, notes }) => resolveFraudRecord(recordId, action, notes),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['fraudRecords'] })
      toast.success(res.message)
    },
    onError: (err: any) => {
      toast.error(err?.message || 'Failed to resolve record.')
    },
  })
}

export function useCreateVendorMutation() {
  const queryClient = useQueryClient()
  return useMutation<Vendor, Error, VendorCreate>({
    mutationFn: (vendor: VendorCreate) => createOrUpdateVendor(vendor),
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['fraudVendors'] })
      toast.success(`Trusted vendor "${saved.name}" registered successfully.`)
    },
    onError: (err: any) => {
      toast.error(err?.message || 'Failed to register vendor.')
    },
  })
}
