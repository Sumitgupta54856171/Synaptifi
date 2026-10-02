import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  scanMultiTransactionMatches,
  applyMultiTransactionMatch,
  fetchExceptions,
  fetchLedger,
  fetchPreIdentifiedSplitCandidates,
  fetchSplitSettings,
  updateSplitSettings,
  autoAcceptQualifiedSplits,
  rejectSplitCandidate,
  approveVendorPattern,
} from '../services/api'
import type {
  MultiMatchScanResponse,
  Invoice,
  BankLedger,
  PreIdentifiedSplitCandidate,
  SplitSettings,
  AutoAcceptQualifiedResponse,
  RejectSplitCandidateResponse,
  ApproveVendorPatternRequest,
  ApproveVendorPatternResponse,
} from '../types'
import { toast } from '@/components/ui/sonner'

export const SPLIT_RECONCILIATION_QUERY_KEYS = {
  all: ['splitReconciliation'] as const,
  exceptions: ['splitReconciliation', 'exceptions'] as const,
  unmatchedLedger: ['splitReconciliation', 'unmatchedLedger'] as const,
  preIdentified: ['splitReconciliation', 'preIdentified'] as const,
  settings: ['splitReconciliation', 'settings'] as const,
}

export function useSplitExceptions() {
  return useQuery<Invoice[]>({
    queryKey: SPLIT_RECONCILIATION_QUERY_KEYS.exceptions,
    queryFn: () => fetchExceptions(),
    staleTime: 1000 * 30,
  })
}

export function useSplitUnmatchedLedger() {
  return useQuery<BankLedger[]>({
    queryKey: SPLIT_RECONCILIATION_QUERY_KEYS.unmatchedLedger,
    queryFn: () => fetchLedger(false),
    staleTime: 1000 * 30,
  })
}

/** Fast query — returns invoices the AI agent already flagged as split candidates. No combinatorial scan. */
export function usePreIdentifiedSplitCandidates() {
  return useQuery<PreIdentifiedSplitCandidate[]>({
    queryKey: SPLIT_RECONCILIATION_QUERY_KEYS.preIdentified,
    queryFn: async () => {
      const res = await fetchPreIdentifiedSplitCandidates()
      return res.candidates
    },
    staleTime: 1000 * 60,
  })
}

export function useScanSplitMatchesMutation() {
  return useMutation<MultiMatchScanResponse, Error>({
    mutationFn: () => scanMultiTransactionMatches(),
    onError: (err) => {
      toast.error('Scan Error', {
        description: err.message || 'Multi-transaction scan failed.',
      })
    },
  })
}

export function useApplySplitMatchMutation() {
  const queryClient = useQueryClient()
  return useMutation<
    { status: string; reconciled_amount: number },
    Error,
    { invoiceId: number; ledgerIds: number[]; userNote?: string }
  >({
    mutationFn: ({ invoiceId, ledgerIds, userNote }) =>
      applyMultiTransactionMatch(invoiceId, ledgerIds, userNote),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: SPLIT_RECONCILIATION_QUERY_KEYS.all })
      toast.success('Split Reconciliation Applied', {
        description: `Combined transactions totaling $${res.reconciled_amount.toFixed(2)}.`,
      })
    },
    onError: (err) => {
      toast.error('Reconciliation Failed', {
        description: err.message || 'Failed to apply split reconciliation.',
      })
    },
  })
}

export function useSplitSettings() {
  return useQuery<SplitSettings>({
    queryKey: SPLIT_RECONCILIATION_QUERY_KEYS.settings,
    queryFn: () => fetchSplitSettings(),
    staleTime: 1000 * 60,
  })
}

export function useUpdateSplitSettingsMutation() {
  const queryClient = useQueryClient()
  return useMutation<
    SplitSettings,
    Error,
    { split_auto_accept_pct?: number | null; split_auto_accept_amount?: number | null }
  >({
    mutationFn: (payload) => updateSplitSettings(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SPLIT_RECONCILIATION_QUERY_KEYS.settings })
      toast.success('Settings Saved', {
        description: 'Split auto-accept shortfall limit updated.',
      })
    },
    onError: (err) => {
      toast.error('Save Failed', {
        description: err.message || 'Failed to save split auto-acceptance settings.',
      })
    },
  })
}

export function useAutoAcceptQualifiedMutation() {
  const queryClient = useQueryClient()
  return useMutation<AutoAcceptQualifiedResponse, Error>({
    mutationFn: () => autoAcceptQualifiedSplits(),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: SPLIT_RECONCILIATION_QUERY_KEYS.all })
      if (res.auto_accepted_count > 0) {
        toast.success('Auto-Accept Complete', {
          description: res.message,
        })
      } else {
        toast.info('No Matches', {
          description: 'No pending split candidates qualify under your current limit.',
        })
      }
    },
    onError: (err) => {
      toast.error('Auto-Accept Failed', {
        description: err.message || 'Failed to auto-accept split matches.',
      })
    },
  })
}

export function useRejectSplitCandidateMutation() {
  const queryClient = useQueryClient()
  return useMutation<
    RejectSplitCandidateResponse,
    Error,
    { invoiceId: number; reason?: string }
  >({
    mutationFn: ({ invoiceId, reason }) => rejectSplitCandidate(invoiceId, reason),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: SPLIT_RECONCILIATION_QUERY_KEYS.all })
      toast.success('Split Candidate Rejected', {
        description: res.message || 'Invoice remains in Exceptions review.',
      })
    },
    onError: (err) => {
      toast.error('Rejection Failed', {
        description: err.message || 'Failed to reject split candidate.',
      })
    },
  })
}

export function useApproveVendorPatternMutation() {
  const queryClient = useQueryClient()
  return useMutation<
    ApproveVendorPatternResponse,
    Error,
    ApproveVendorPatternRequest
  >({
    mutationFn: (payload) => approveVendorPattern(payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: SPLIT_RECONCILIATION_QUERY_KEYS.all })
      toast.success('Vendor Pattern Approved', {
        description: `Verified pattern '${res.bank_party_name}' ↔ '${res.vendor_name}' saved to history.`,
      })
    },
    onError: (err) => {
      toast.error('Pattern Approval Failed', {
        description: err.message || 'Failed to approve vendor pattern.',
      })
    },
  })
}

