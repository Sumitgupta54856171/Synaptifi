import { useState, useEffect } from 'react'
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card'
import { toast } from '@/components/ui/sonner'
import {
  Sparkles,
  CheckCircle2,
  AlertCircle,
  UploadCloud,
} from 'lucide-react'
import {
  useSplitExceptions,
  useSplitUnmatchedLedger,
  useScanSplitMatchesMutation,
  useApplySplitMatchMutation,
} from '../hooks/useSplitReconciliation'
import {
  SplitHeader,
  SplitMetricsCards,
  SplitCandidatesList,
  SplitHowItWorksCard,
} from '../components/splitReconciliation'
import { BankStatementUpload } from '../components/BankStatementUpload'
import type { MultiMatchCandidate, BannerNotification } from '../types'

export function SplitReconciliationPage() {
  const { data: exceptions = [], isLoading: loadingExceptions, refetch: refetchExceptions } = useSplitExceptions()
  const { data: unmatchedLedgers = [], isLoading: loadingLedgers, refetch: refetchLedgers } = useSplitUnmatchedLedger()
  const scanMutation = useScanSplitMatchesMutation()
  const applyMutation = useApplySplitMatchMutation()

  const [candidates, setCandidates] = useState<MultiMatchCandidate[]>([])
  const [showUploadModal, setShowUploadModal] = useState(false)
  const [notification, setNotification] = useState<BannerNotification | null>(null)
  const [auditNotes, setAuditNotes] = useState<Record<number, string>>({})
  const [expandedCandidates, setExpandedCandidates] = useState<Record<number, boolean>>({})

  const loadingData = loadingExceptions || loadingLedgers
  const scanning = scanMutation.isPending
  const applyingInvoiceId = applyMutation.isPending && applyMutation.variables ? applyMutation.variables.invoiceId : null

  // Run Multi-Transaction Scan
  const handleScanMatches = async () => {
    setNotification(null)
    scanMutation.mutate(undefined, {
      onSuccess: (res) => {
        setCandidates(res.candidates)

        // Auto-expand all discovered candidates
        const initExpanded: Record<number, boolean> = {}
        res.candidates.forEach((c) => {
          initExpanded[c.invoice_id] = true
        })
        setExpandedCandidates(initExpanded)

        if (res.matches_found > 0) {
          const msg = `Identified ${res.matches_found} multi-transaction combination match${
            res.matches_found > 1 ? 'es' : ''
          }!`
          setNotification({
            type: 'success',
            message: msg,
            subMessage: 'Review the breakdown below and click Approve & Reconcile.',
          })
          toast.success(msg, {
            description: 'Candidate multi-transaction split combinations ready for approval.',
          })
        } else {
          const msg = 'Scan completed. No split-payment combinations found.'
          setNotification({
            type: 'info',
            message: msg,
            subMessage: `Scanned ${res.total_exceptions_scanned} exception invoices against ${unmatchedLedgers.length} unmatched transactions.`,
          })
          toast.info('Split Match Scan Finished', {
            description: `Scanned ${res.total_exceptions_scanned} invoices against ${unmatchedLedgers.length} transactions.`,
          })
        }
      },
      onError: (err) => {
        setNotification({
          type: 'destructive',
          message: err.message || 'Multi-transaction scan failed.',
        })
      },
    })
  }

  // Auto scan on initial mount once data is ready if exceptions and ledgers exist
  useEffect(() => {
    if (!loadingData && exceptions.length > 0 && unmatchedLedgers.length >= 2 && candidates.length === 0 && !scanMutation.isSuccess && !scanMutation.isPending) {
      handleScanMatches()
    }
  }, [loadingData, exceptions.length, unmatchedLedgers.length])

  // Apply Multi-Match
  const handleApplyMatch = (candidate: MultiMatchCandidate) => {
    const ledgerIds = candidate.transactions.map((t) => t.id)
    const userNote = auditNotes[candidate.invoice_id] || ''
    const invCode = candidate.invoice_number || `INV-${String(candidate.invoice_id).padStart(4, '0')}`

    applyMutation.mutate(
      { invoiceId: candidate.invoice_id, ledgerIds, userNote },
      {
        onSuccess: (res) => {
          const successTitle = `Successfully reconciled Invoice ${invCode} (${candidate.vendor_name})!`
          const successSub = `Combined ${ledgerIds.length} split transactions totaling $${res.reconciled_amount.toFixed(2)}.`

          setNotification({
            type: 'success',
            message: successTitle,
            subMessage: successSub,
          })

          // Remove candidate from list
          setCandidates((prev) => prev.filter((c) => c.invoice_id !== candidate.invoice_id))
          refetchExceptions()
          refetchLedgers()
        },
        onError: (err) => {
          setNotification({
            type: 'destructive',
            message: err.message || 'Failed to apply multi-transaction match.',
          })
        },
      }
    )
  }

  const toggleExpand = (invoiceId: number) => {
    setExpandedCandidates((prev) => ({
      ...prev,
      [invoiceId]: !prev[invoiceId],
    }))
  }

  const handleAuditNoteChange = (invoiceId: number, note: string) => {
    setAuditNotes((prev) => ({
      ...prev,
      [invoiceId]: note,
    }))
  }

  const refreshAllData = () => {
    refetchExceptions()
    refetchLedgers()
  }

  return (
    <div className="space-y-8 animate-fade-in pb-12">
      {/* Top Banner Notification */}
      {notification && (
        <div
          className={`p-4 rounded-xl border flex items-start justify-between shadow-xs transition-all ${
            notification.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-900 dark:text-emerald-200'
              : notification.type === 'destructive'
              ? 'bg-rose-500/10 border-rose-500/20 text-rose-900 dark:text-rose-200'
              : 'bg-blue-500/10 border-blue-500/20 text-blue-900 dark:text-blue-200'
          }`}
        >
          <div className="flex items-start gap-3">
            {notification.type === 'success' ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            ) : notification.type === 'destructive' ? (
              <AlertCircle className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            ) : (
              <Sparkles className="h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
            )}
            <div>
              <p className="font-semibold text-sm">{notification.message}</p>
              {notification.subMessage && (
                <p className="text-xs opacity-90 mt-0.5">{notification.subMessage}</p>
              )}
            </div>
          </div>
          <button
            onClick={() => setNotification(null)}
            className="text-xs opacity-60 hover:opacity-100 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Page Header */}
      <SplitHeader
        scanning={scanning}
        showUploadModal={showUploadModal}
        onToggleUploadModal={() => setShowUploadModal(!showUploadModal)}
        onScanMatches={handleScanMatches}
      />

      {/* Summary Metric Cards */}
      <SplitMetricsCards
        exceptionsCount={exceptions.length}
        unmatchedLedgersCount={unmatchedLedgers.length}
        candidatesCount={candidates.length}
      />

      {/* Upload Drawer / Section */}
      {showUploadModal && (
        <Card className="border-indigo-200 dark:border-indigo-900/50 bg-indigo-50/20 dark:bg-indigo-950/10">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <UploadCloud className="h-5 w-5 text-indigo-600" />
              Upload Bank Statement / Split Ledger Deposits
            </CardTitle>
            <CardDescription className="text-xs">
              Upload bank statements (PDF, CSV, TSV) to automatically extract and populate new bank transactions for reconciliation.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <BankStatementUpload
              onUploadSuccess={() => {
                refreshAllData()
                handleScanMatches()
              }}
            />
          </CardContent>
        </Card>
      )}

      {/* Split Payment Candidates List */}
      <SplitCandidatesList
        candidates={candidates}
        scanning={scanning}
        loadingData={loadingData}
        applyingInvoiceId={applyingInvoiceId}
        expandedCandidates={expandedCandidates}
        auditNotes={auditNotes}
        onRefreshData={refreshAllData}
        onScanMatches={handleScanMatches}
        onOpenUpload={() => setShowUploadModal(true)}
        onToggleExpand={toggleExpand}
        onAuditNoteChange={handleAuditNoteChange}
        onApplyMatch={handleApplyMatch}
      />

      {/* How it Works Footer */}
      <SplitHowItWorksCard />
    </div>
  )
}
