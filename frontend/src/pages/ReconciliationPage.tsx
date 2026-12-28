import { UnallocatedPayments } from '@/components/reconciliation/UnallocatedPayments'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from '@/components/ui/sonner'
import { CheckCircle2, AlertTriangle, Sparkles } from 'lucide-react'
import {
  useReconciliationStats,
  useReconciliationExceptions,
  useEmailConfig,
  useDuplicateAudit,
  useRunReconciliationMutation,
  useResolveDuplicatesMutation,
  useResolveExceptionMutation,
  useAcceptPartialMatchMutation,
  useSendVendorEmailMutation,
  useGenerateVendorDraftEmailMutation,
} from '../hooks/useReconciliation'
import {
  ReconciliationHeader,
  ReconciliationControls,
  ReconciliationStatsCards,
  ReconciliationOutcomeCard,
  ExceptionsTable,
  ResolutionModal,
  VendorInquiryModal,
  DiagnosticsModal,
} from '../components/reconciliation'
import { useLazyLoad } from '../hooks/useLazyLoad'
import { runNotice } from '../services/reconciliationRun'
import type { Invoice, BannerNotification, ReconciliationResponse } from '../types'

export function ReconciliationPage() {
  const navigate = useNavigate()

  // TanStack Queries
  const { data: stats = null, isLoading: loadingStats, refetch: refetchStats } = useReconciliationStats()
  const { data: exceptions = [], isLoading: loadingExceptions, refetch: refetchExceptions } = useReconciliationExceptions()
  const { data: emailConfig = null, refetch: refetchEmailConfig } = useEmailConfig()
  const { data: auditReport = null, refetch: refetchAudit } = useDuplicateAudit()

  // TanStack Mutations
  const runReconMutation = useRunReconciliationMutation()
  const resolveDuplicatesMutation = useResolveDuplicatesMutation()
  const resolveExceptionMutation = useResolveExceptionMutation()
  const acceptPartialMutation = useAcceptPartialMatchMutation()
  const sendEmailMutation = useSendVendorEmailMutation()
  const generateDraftMutation = useGenerateVendorDraftEmailMutation()

  // Local Page State
  const [notification, setNotification] = useState<BannerNotification | null>(null)
  const [lastReconResult, setLastReconResult] = useState<ReconciliationResponse | null>(null)

  // AI Reconciliation Controls & 5-Layer Fee Protocol State
  const [settings, setSettings] = useState({
    preview: true,
    retry_exceptions: true,
    combination_limit: 5,
    allow_many_to_one: false,
    verify_relationships: true,
    match_by_value: true,
    complete_partials: true,
    detect_partials: true,
  })
  const [specialInstructions, setSpecialInstructions] = useState('')
  const [feeCutMode, setFeeCutMode] = useState<'auto' | 'custom' | '1.0' | '1.5' | '2.0' | '2.5' | '3.0'>('auto')
  const [customFeePct, setCustomFeePct] = useState('2.5')
  const [maxFeeLimit, setMaxFeeLimit] = useState('100.00')
  const [showConfigPanel, setShowConfigPanel] = useState(true)

  // Vendor Follow-up (Auto-Email) Dialog State
  const [reviewingEmailInvoice, setReviewingEmailInvoice] = useState<Invoice | null>(null)
  const [emailRecipient, setEmailRecipient] = useState('')
  const [emailDraftText, setEmailDraftText] = useState('')

  // Resolution Modal State
  const [resolvingItem, setResolvingItem] = useState<{
    invoice: Invoice
    action: 'paid' | 'rejected'
  } | null>(null)
  const [resolutionNote, setResolutionNote] = useState('')

  // Full Detail Modal State
  const [viewingDetailInvoice, setViewingDetailInvoice] = useState<Invoice | null>(null)

  // Lazy loading for exceptions table
  const {
    visibleItems: visibleExceptions,
    hasMore: hasMoreExceptions,
    loadMore: loadMoreExceptions,
  } = useLazyLoad<Invoice>(exceptions, { batchSize: 15, stepSize: 15 })

  const refreshAll = () => {
    refetchStats()
    refetchExceptions()
    refetchEmailConfig()
    refetchAudit()
  }

  // Run AI Reconciliation
  const handleRunReconciliation = () => {
    if (runReconMutation.isPending) return
    setNotification(null)
    let expected_fee_pct: number | undefined = undefined
    if (feeCutMode !== 'auto') {
      const val = parseFloat(feeCutMode === 'custom' ? customFeePct : feeCutMode)
      if (!Number.isFinite(val) || val < 0 || val > 25) return toast.error('Choose a fee percentage from 0 to 25.')
      expected_fee_pct = val
    }
    const max_fee = parseFloat(maxFeeLimit)
    if (!Number.isFinite(max_fee) || max_fee < 0) return toast.error('Enter a non-negative fee ceiling.')

    setLastReconResult(null)
    runReconMutation.mutate(
      {
        special_instructions: specialInstructions.trim() || undefined,
        expected_fee_pct,
        max_fee_amount: max_fee,
        ...settings,
      },
      {
        onSuccess: (result) => {
          setLastReconResult(result)
          setNotification({
            type: 'success',
            message: result.preview ? 'Preview ready. No payments or invoices changed.' : 'Reconciliation completed.',
            subMessage: `Processed: ${result.total_processed} | ${result.preview ? 'Proposed paid' : 'Auto-paid'}: ${result.reconciled_paid_count} | Partial: ${result.partial_count} | Scheduled: ${result.scheduled_count} | Flagged for review: ${result.flagged_exception_count}`,
          })
          refreshAll()
        },
        onError: (err) => {
          setNotification(runNotice(err))
        },
      }
    )
  }

  // Resolve Duplicate Matches
  const handleResolveDuplicates = () => {
    resolveDuplicatesMutation.mutate(undefined, {
      onSuccess: () => {
        refreshAll()
      },
    })
  }

  // Open confirmation modal for manual resolution
  const handleInitiateResolution = (invoice: Invoice, action: 'paid' | 'rejected') => {
    if (action === 'paid' && invoice.status === 'paid') {
      const invLabel = invoice.invoice_number || `INV-${invoice.id}`
      toast.error('Invoice Already Paid', {
        description: `Invoice #${invoice.id} (${invLabel}) is already marked as PAID.`,
      })
      setNotification({
        type: 'destructive',
        message: `Invoice #${invoice.id} (${invLabel}) is already PAID`,
        subMessage: 'This invoice has already been fully reconciled and paid. Re-approval is blocked.',
      })
      return
    }
    setResolvingItem({ invoice, action })
    setResolutionNote(
      action === 'paid'
        ? 'Manually approved and reconciled by CFO: Verified bank statement reference.'
        : 'Manually rejected by CFO: Discrepancy confirmed invalid.'
    )
  }

  // Confirm manual resolution
  const handleConfirmResolution = () => {
    if (!resolvingItem) return
    const { invoice, action } = resolvingItem
    const finalNote = resolutionNote.trim() || ''

    resolveExceptionMutation.mutate(
      { invoiceId: invoice.id, action, resolutionNotes: finalNote },
      {
        onSuccess: () => {
          setNotification({
            type: 'success',
            message: `Invoice #${invoice.id} successfully marked as ${action.toUpperCase()}`,
            subMessage: finalNote ? `Note: "${finalNote}"` : undefined,
          })
          setResolvingItem(null)
          refreshAll()
        },
      }
    )
  }

  // Accept Partial Match
  const handleAcceptPartialMatch = (invoice: Invoice) => {
    acceptPartialMutation.mutate(
      { invoiceId: invoice.id, notes: 'Accepted partial match from Exception Review Queue' },
      {
        onSuccess: (res) => {
          setNotification({
            type: 'success',
            message: `Partial Match Accepted: Invoice #${invoice.id}`,
            subMessage: `Paid $${res.already_paid.toFixed(2)} of $${res.total_amount.toFixed(2)}. Remainder of $${res.remaining_balance.toFixed(2)} active under Partial Matching.`,
          })
          navigate('/partial-matching#active-partial-invoices', {
            state: { highlightInvoiceId: invoice.id },
          })
        },
      }
    )
  }

  // Open Vendor Email Dialog
  const handleOpenEmailDialog = (invoice: Invoice) => {
    setReviewingEmailInvoice(invoice)
    const fallbackEmail =
      invoice.vendor_email ||
      `${invoice.vendor_name.toLowerCase().replace(/[^a-z0-9]/g, '')}@accounting-partner.com`
    setEmailRecipient(fallbackEmail)

    if (invoice.draft_email_content) {
      setEmailDraftText(invoice.draft_email_content)
    } else {
      setEmailDraftText('')
      generateDraftMutation.mutate(invoice.id, {
        onSuccess: (genRes) => {
          setEmailDraftText(genRes.draft_email_content)
          setEmailRecipient(genRes.vendor_email)
        },
        onError: () => {
          setEmailDraftText(
            `Dear ${invoice.vendor_name} Accounts Receivable,\n\n` +
            `During our autonomous financial reconciliation process, our system identified an unresolved payment discrepancy:\n\n` +
            `• Invoice Reference: ${invoice.invoice_number || `INV-${String(invoice.id).padStart(4, '0')}`}\n` +
            `• Invoiced Amount: $${invoice.amount.toFixed(2)}\n` +
            `• Issue Detected: ${invoice.reasoning || invoice.resolution_notes || 'Pending matching bank credit'}\n\n` +
            `Please provide an updated statement of account or bank remittance advice.\n\n` +
            `Sincerely,\nAutonomous Office of the CFO`
          )
        },
      })
    }
  }

  // Send Vendor Email
  const handleSendVendorEmail = () => {
    if (!reviewingEmailInvoice) return
    sendEmailMutation.mutate(
      {
        invoiceId: reviewingEmailInvoice.id,
        vendorEmail: emailRecipient,
        emailContent: emailDraftText,
      },
      {
        onSuccess: (res) => {
          setNotification({
            type: 'success',
            message: res.message,
            subMessage: `Sent to: ${res.vendor_email}${res.is_real_email ? ' (Delivered via Gmail)' : ' (Audit Confirmed)'}`,
          })
          setReviewingEmailInvoice(null)
          refreshAll()
        },
      }
    )
  }

  return (
    <div className="workspace-page space-y-6">
      {/* Top Banner & AI Trigger Bar */}
      <ReconciliationHeader
        preview={settings.preview}
        phase={runReconMutation.phase}
        cancelling={runReconMutation.cancelling}
        reconciling={runReconMutation.isPending}
        loading={loadingStats || loadingExceptions}
        onRefresh={refreshAll}
        onRunReconciliation={handleRunReconciliation}
        onCancel={runReconMutation.cancel}
      />

      {/* AI Reconciliation Controls & 5-Layer Fee Protocol */}
      <fieldset disabled={runReconMutation.isPending} className="min-w-0">
        <ReconciliationControls
          settings={settings}
          onSettingsChange={setSettings}
          showConfigPanel={showConfigPanel}
          specialInstructions={specialInstructions}
          feeCutMode={feeCutMode}
          customFeePct={customFeePct}
          maxFeeLimit={maxFeeLimit}
          auditReport={auditReport}
          resolvingDuplicates={resolveDuplicatesMutation.isPending}
          onTogglePanel={() => setShowConfigPanel((prev) => !prev)}
          onSpecialInstructionsChange={setSpecialInstructions}
          onFeeCutModeChange={setFeeCutMode}
          onCustomFeePctChange={setCustomFeePct}
          onMaxFeeLimitChange={setMaxFeeLimit}
          onResolveDuplicates={handleResolveDuplicates}
        />
      </fieldset>

      {/* Notification Toast / Banner */}
      {notification && (
        <div
          className={`p-4 rounded-xl border transition-all ${
            notification.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : notification.type === 'destructive'
              ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
              : 'bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-200'
          }`}
        >
          <div className="flex items-start justify-between">
            <div className="flex items-start gap-3">
              {notification.type === 'success' ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
              ) : notification.type === 'destructive' ? (
                <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
              ) : (
                <Sparkles className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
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
              className="text-xs opacity-60 hover:opacity-100 p-1 cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Latest Outcome Details */}
      <ReconciliationOutcomeCard
        lastReconResult={lastReconResult}
        onDismiss={() => setLastReconResult(null)}
      />

      {/* High-Level CFO Statistics Grid */}
      <ReconciliationStatsCards stats={stats} loadingStats={loadingStats} />

      <UnallocatedPayments />

      {/* Exceptions Review Queue Table */}
      <ExceptionsTable
        exceptions={exceptions}
        visibleExceptions={visibleExceptions}
        hasMoreExceptions={hasMoreExceptions}
        loadingExceptions={loadingExceptions}
        processingId={
          resolveExceptionMutation.isPending && resolveExceptionMutation.variables
            ? resolveExceptionMutation.variables.invoiceId
            : null
        }
        generatingInvoiceId={
          generateDraftMutation.isPending ? (generateDraftMutation.variables ?? null) : null
        }
        acceptingPartialId={
          acceptPartialMutation.isPending && acceptPartialMutation.variables
            ? acceptPartialMutation.variables.invoiceId
            : null
        }
        onLoadMore={loadMoreExceptions}
        onOpenEmailDialog={handleOpenEmailDialog}
        onAcceptPartialMatch={handleAcceptPartialMatch}
        onInitiateResolution={handleInitiateResolution}
        onViewDetail={setViewingDetailInvoice}
      />

      {/* Manual Resolution Modal */}
      <ResolutionModal
        resolvingItem={resolvingItem}
        resolutionNote={resolutionNote}
        processingId={
          resolveExceptionMutation.isPending && resolveExceptionMutation.variables
            ? resolveExceptionMutation.variables.invoiceId
            : null
        }
        onNoteChange={setResolutionNote}
        onClose={() => setResolvingItem(null)}
        onConfirm={handleConfirmResolution}
      />

      {/* Vendor Follow-up Inquiry Modal */}
      <VendorInquiryModal
        reviewingEmailInvoice={reviewingEmailInvoice}
        emailRecipient={emailRecipient}
        emailDraftText={emailDraftText}
        generatingEmail={generateDraftMutation.isPending}
        sendingEmail={sendEmailMutation.isPending}
        emailConfig={emailConfig}
        onEmailRecipientChange={setEmailRecipient}
        onEmailDraftTextChange={setEmailDraftText}
        onClose={() => setReviewingEmailInvoice(null)}
        onSendEmail={handleSendVendorEmail}
      />

      {/* Diagnostics / Full Detail Modal */}
      <DiagnosticsModal
        viewingDetailInvoice={viewingDetailInvoice}
        acceptingPartialId={
          acceptPartialMutation.isPending && acceptPartialMutation.variables
            ? acceptPartialMutation.variables.invoiceId
            : null
        }
        onClose={() => setViewingDetailInvoice(null)}
        onAcceptPartialMatch={(inv) => {
          setViewingDetailInvoice(null)
          handleAcceptPartialMatch(inv)
        }}
        onApprove={(inv) => {
          setViewingDetailInvoice(null)
          handleInitiateResolution(inv, 'paid')
        }}
        onReject={(inv) => {
          setViewingDetailInvoice(null)
          handleInitiateResolution(inv, 'rejected')
        }}
      />
    </div>
  )
}
