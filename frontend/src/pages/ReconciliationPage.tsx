import { useEffect, useState, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card'
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { toast } from '@/components/ui/sonner'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import {
  Sparkles,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RefreshCw,
  Loader2,
  Bot,
  Mail,
  Send,
  AlertCircle,
  Layers,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Calendar,
  Building2,
  Check,
  Percent,
  SlidersHorizontal,
  ShieldCheck,
  Scale,
  Wrench,
} from 'lucide-react'
import {
  auditDuplicateMatches,
  resolveDuplicateMatches,
  fetchEmailStatus,
  fetchStats,
  fetchExceptions,
  generateVendorDraftEmail,
  resolveException,
  acceptExceptionPartialMatch,
  runReconciliation,
  sendVendorEmail,
} from '../services/api'
import type { DashboardStats, EmailConfigStatus, Invoice, BannerNotification, ReconciliationResponse, ReconciliationAuditReport } from '../types'
import { useLazyLoad } from '../hooks/useLazyLoad'

export function ReconciliationPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [exceptions, setExceptions] = useState<Invoice[]>([])
  const [emailConfig, setEmailConfig] = useState<EmailConfigStatus | null>(null)
  const [loadingStats, setLoadingStats] = useState(true)
  const [loadingExceptions, setLoadingExceptions] = useState(true)
  const [reconciling, setReconciling] = useState(false)
  const [processingId, setProcessingId] = useState<number | null>(null)
  const [notification, setNotification] = useState<BannerNotification | null>(null)
  const [lastReconResult, setLastReconResult] = useState<ReconciliationResponse | null>(null)

  // AI Reconciliation Controls & 5-Layer Fee Protocol State
  const [specialInstructions, setSpecialInstructions] = useState('')
  const [feeCutMode, setFeeCutMode] = useState<'auto' | 'custom' | '1.0' | '1.5' | '2.0' | '2.5' | '3.0'>('auto')
  const [customFeePct, setCustomFeePct] = useState('2.5')
  const [maxFeeLimit, setMaxFeeLimit] = useState('100.00')
  const [showConfigPanel, setShowConfigPanel] = useState(true)

  // Reconciliation Integrity & Duplicate Match Audit State
  const [auditReport, setAuditReport] = useState<ReconciliationAuditReport | null>(null)
  const [resolvingDuplicates, setResolvingDuplicates] = useState(false)

  // Autonomous Vendor Follow-up (Auto-Email) Dialog State
  const [reviewingEmailInvoice, setReviewingEmailInvoice] = useState<Invoice | null>(null)
  const [emailRecipient, setEmailRecipient] = useState('')
  const [emailDraftText, setEmailDraftText] = useState('')
  const [sendingEmail, setSendingEmail] = useState(false)
  const [generatingEmail, setGeneratingEmail] = useState(false)
  const [generatingInvoiceId, setGeneratingInvoiceId] = useState<number | null>(null)

  // Modal / prompt state for custom resolution note
  const [resolvingItem, setResolvingItem] = useState<{
    invoice: Invoice
    action: 'paid' | 'rejected'
  } | null>(null)
  const [resolutionNote, setResolutionNote] = useState('')

  // State for full detail modal
  const [viewingDetailInvoice, setViewingDetailInvoice] = useState<Invoice | null>(null)
  const navigate = useNavigate()
  const [acceptingPartialId, setAcceptingPartialId] = useState<number | null>(null)

  const loadData = useCallback(async () => {
    setLoadingStats(true)
    setLoadingExceptions(true)
    try {
      const [statsData, exceptionsData, emailStatus, auditData] = await Promise.all([
        fetchStats(),
        fetchExceptions(),
        fetchEmailStatus().catch(() => null),
        auditDuplicateMatches().catch(() => null),
      ])
      setStats(statsData)
      setExceptions(exceptionsData)
      if (emailStatus) setEmailConfig(emailStatus)
      if (auditData) setAuditReport(auditData)
    } catch (err: unknown) {
      console.error('Failed to load reconciliation data:', err)
      const errMsg = err instanceof Error ? err.message : 'Could not fetch reconciliation metrics'
      setNotification({
        type: 'destructive',
        message: errMsg,
      })
      toast.error('Connection Issue', {
        description: errMsg,
      })
    } finally {
      setLoadingStats(false)
      setLoadingExceptions(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Resolve Duplicate Matches
  const handleResolveDuplicates = async () => {
    setResolvingDuplicates(true)
    try {
      const res = await resolveDuplicateMatches()
      setAuditReport(res.updated_audit)
      toast.success('Duplicate Matches Resolved', {
        description: `Resolved ${res.resolved_count} duplicate match(es). Primary invoices retained as paid; unlinked duplicates flagged for review.`,
      })
      await loadData()
    } catch (err: unknown) {
      console.error('Failed to resolve duplicate matches:', err)
      const errMsg = err instanceof Error ? err.message : 'Failed to resolve duplicate matches'
      toast.error('Duplicate Resolution Failed', { description: errMsg })
    } finally {
      setResolvingDuplicates(false)
    }
  }

  // Execute AI Agent Reconciliation
  const handleRunReconciliation = async () => {
    setReconciling(true)
    setNotification(null)
    try {
      let expected_fee_pct: number | undefined = undefined
      if (feeCutMode !== 'auto') {
        const val = parseFloat(feeCutMode === 'custom' ? customFeePct : feeCutMode)
        if (!isNaN(val) && val >= 0) {
          expected_fee_pct = val
        }
      }
      const max_fee = parseFloat(maxFeeLimit)
      const max_fee_amount = !isNaN(max_fee) && max_fee > 0 ? max_fee : undefined

      const result = await runReconciliation({
        special_instructions: specialInstructions.trim() || undefined,
        expected_fee_pct,
        max_fee_amount,
      })
      setLastReconResult(result)
      setNotification({
        type: 'success',
        message: 'AI Reconciliation engine completed successfully!',
        subMessage: `Processed: ${result.total_processed} | Auto-paid: ${result.reconciled_paid_count} | Flagged for review: ${result.flagged_exception_count}`,
      })
      toast.success('AI Reconciliation Engine Completed', {
        description: `Auto-paid: ${result.reconciled_paid_count} | Flagged for review: ${result.flagged_exception_count} | Processed: ${result.total_processed}`,
      })
      // Refresh exception queue and statistics
      await loadData()
    } catch (err: unknown) {
      console.error('Reconciliation execution error:', err)
      const errMsg = err instanceof Error ? err.message : 'AI Reconciliation execution failed.'
      setNotification({
        type: 'destructive',
        message: 'Reconciliation Failed',
        subMessage: errMsg,
      })
      toast.error('Reconciliation Failed', {
        description: errMsg,
      })
    } finally {
      setReconciling(false)
    }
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
        ? `Manually approved and reconciled by CFO: Verified bank statement reference.`
        : `Manually rejected by CFO: Discrepancy confirmed invalid.`
    )
  }

  // Execute resolution with note
  const handleConfirmResolution = async () => {
    if (!resolvingItem) return
    const { invoice, action } = resolvingItem
    const finalNote = resolutionNote.trim() || undefined

    if (action === 'paid' && invoice.status === 'paid') {
      const invLabel = invoice.invoice_number || `INV-${invoice.id}`
      toast.error('Invoice Already Paid', {
        description: `Invoice #${invoice.id} (${invLabel}) is already marked as PAID.`,
      })
      setNotification({
        type: 'destructive',
        message: `Invoice #${invoice.id} (${invLabel}) is already PAID`,
        subMessage: 'Cannot re-approve an invoice that is already marked as PAID.',
      })
      setResolvingItem(null)
      return
    }

    setProcessingId(invoice.id)
    try {
      await resolveException(invoice.id, action, finalNote || '')
      setNotification({
        type: 'success',
        message: `Invoice #${invoice.id} successfully marked as ${action.toUpperCase()}`,
        subMessage: finalNote ? `Note: "${finalNote}"` : undefined,
      })
      toast.success(`Invoice #${invoice.id} Resolved`, {
        description: `Marked as ${action.toUpperCase()}${finalNote ? ` • ${finalNote}` : ''}`,
      })
      setResolvingItem(null)
      await loadData()
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Action failed'
      setNotification({
        type: 'destructive',
        message: `Failed to resolve Invoice #${invoice.id}`,
        subMessage: errMsg,
      })
      toast.error('Resolution Failed', {
        description: errMsg,
      })
    } finally {
      setProcessingId(null)
    }
  }

  // Accept Partial Match Handler
  const handleAcceptPartialMatch = async (invoice: Invoice) => {
    setAcceptingPartialId(invoice.id)
    try {
      const res = await acceptExceptionPartialMatch(
        invoice.id,
        'Accepted partial match from Exception Review Queue'
      )
      toast.success(`Partial Match Accepted for Invoice #${invoice.id}`, {
        description: `Credited $${res.already_paid.toFixed(2)}. Outstanding remainder: $${res.remaining_balance.toFixed(2)}. Navigating to Partial Matching tracker...`,
      })
      setNotification({
        type: 'success',
        message: `Partial Match Accepted: Invoice #${invoice.id}`,
        subMessage: `Paid $${res.already_paid.toFixed(2)} of $${res.total_amount.toFixed(2)}. Remainder of $${res.remaining_balance.toFixed(2)} active under Partial Matching.`,
      })
      navigate('/partial-matching#active-partial-invoices', {
        state: { highlightInvoiceId: invoice.id },
      })
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to accept partial match'
      toast.error('Partial Match Failed', { description: msg })
      setNotification({
        type: 'destructive',
        message: `Failed to accept partial match for Invoice #${invoice.id}`,
        subMessage: msg,
      })
    } finally {
      setAcceptingPartialId(null)
    }
  }

  // Open Autonomous Follow-up Dialog
  const handleOpenEmailDialog = async (invoice: Invoice) => {
    setReviewingEmailInvoice(invoice)
    const fallbackEmail =
      invoice.vendor_email ||
      `${invoice.vendor_name.toLowerCase().replace(/[^a-z0-9]/g, '')}@accounting-partner.com`
    setEmailRecipient(fallbackEmail)

    if (invoice.draft_email_content) {
      setEmailDraftText(invoice.draft_email_content)
    } else {
      setEmailDraftText('')
      setGeneratingEmail(true)
      setGeneratingInvoiceId(invoice.id)
      try {
        const genRes = await generateVendorDraftEmail(invoice.id)
        setEmailDraftText(genRes.draft_email_content)
        setEmailRecipient(genRes.vendor_email)
      } catch (err) {
        console.warn('Could not auto-generate email, using standard fallback:', err)
        setEmailDraftText(
          `Dear ${invoice.vendor_name} Accounts Receivable,\n\n` +
          `During our autonomous financial reconciliation process, our system identified an unresolved payment discrepancy:\n\n` +
          `• Invoice Reference: ${invoice.invoice_number || ('INV-' + String(invoice.id).padStart(4, '0'))}\n` +
          `• Invoiced Amount: $${invoice.amount.toFixed(2)}\n` +
          `• Issue Detected: ${invoice.reasoning || invoice.resolution_notes || 'Pending matching bank credit'}\n\n` +
          `Please provide an updated statement of account or bank remittance advice.\n\n` +
          `Sincerely,\nAutonomous Office of the CFO`
        )
      } finally {
        setGeneratingEmail(false)
        setGeneratingInvoiceId(null)
      }
    }
  }

  // Send the real or simulated email
  const handleSendVendorEmail = async () => {
    if (!reviewingEmailInvoice) return
    setSendingEmail(true)
    try {
      const res = await sendVendorEmail(reviewingEmailInvoice.id, {
        vendor_email: emailRecipient,
        email_content: emailDraftText,
      })

      setNotification({
        type: 'success',
        message: res.message,
        subMessage: `Sent to: ${res.vendor_email}${res.is_real_email ? ' (Delivered via Gmail)' : ' (Audit Confirmed)'}`,
      })
      toast.success('Vendor Inquiry Dispatched', {
        description: `${res.message} • ${res.vendor_email}`,
      })

      setReviewingEmailInvoice(null)
      await loadData()
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Failed to send email'
      setNotification({
        type: 'destructive',
        message: 'Email Dispatch Failed',
        subMessage: errMsg,
      })
      toast.error('Email Dispatch Failed', {
        description: errMsg,
      })
    } finally {
      setSendingEmail(false)
    }
  }

  const {
    visibleItems: visibleExceptions,
    hasMore: hasMoreExceptions,
    loadMore: loadMoreExceptions,
  } = useLazyLoad<Invoice>(exceptions, { batchSize: 15, stepSize: 15 })

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(val)
  }

  return (
    <div className="workspace-page space-y-6">
      {/* Top Banner & AI Reconciliation Trigger Bar */}
      <Card className="shadow-xs border-border/80 bg-card text-card-foreground p-4 sm:p-6 rounded-2xl">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-800/50 shadow-xs">
                <Bot className="h-5 w-5" />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-foreground">
                    Autonomous AI Reconciliation Engine
                  </h1>
                  <Badge variant="outline" className="text-[10px] border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400">
                    Active Pipeline
                  </Badge>
                </div>
              </div>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl leading-relaxed">
              Autonomous 3-way matching for vendor invoices and bank transactions. Ambiguities, partial payments, and discrepancies are routed to this review queue with AI diagnostics.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2.5 w-full md:w-auto shrink-0">
            <Button
              onClick={loadData}
              variant="outline"
              className="border-border bg-background text-foreground hover:bg-muted h-10 sm:h-11 px-3"
              title="Refresh reconciliation data"
            >
              <RefreshCw className={`h-4 w-4 ${loadingStats || loadingExceptions ? 'animate-spin' : ''}`} />
            </Button>

            <Button
              onClick={handleRunReconciliation}
              disabled={reconciling}
              className="flex-1 md:flex-initial bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-600/25 px-5 py-2.5 font-semibold text-xs sm:text-sm h-10 sm:h-11 transition-all justify-center gap-2"
            >
              {reconciling ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Matching Invoices...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 text-amber-300" />
                  <span>Run AI Reconciliation</span>
                </>
              )}
            </Button>
          </div>
        </div>
      </Card>

      {/* AI Reconciliation Protocol & Special Instructions Controls */}
      <Card className="shadow-xs border-border/80 bg-card text-card-foreground p-4 sm:p-5 rounded-2xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/60 pb-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-sm sm:text-base font-semibold text-foreground">
              AI Reconciliation Controls & 5-Layer Fee Protocol
            </h2>
            <Badge variant="outline" className="text-[10px] bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800">
              Protocol Config
            </Badge>
          </div>
          <Button
            variant="ghost"
            size="xs"
            onClick={() => setShowConfigPanel((prev) => !prev)}
            className="text-xs text-muted-foreground hover:text-foreground self-start sm:self-auto gap-1"
          >
            {showConfigPanel ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                <span>Hide Controls</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                <span>Show Controls</span>
              </>
            )}
          </Button>
        </div>

        {showConfigPanel && (
          <div className="space-y-4 pt-1">
            {/* Row 1: Special Instructions */}
            <div className="space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <Bot className="h-3.5 w-3.5 text-indigo-500" />
                  Special Instructions for AI Agent
                </label>
                <span className="text-[11px] text-muted-foreground">
                  Natural language guidelines (vendor fees, memo priorities, tolerances)
                </span>
              </div>
              <Textarea
                value={specialInstructions}
                onChange={(e) => setSpecialInstructions(e.target.value)}
                placeholder="e.g. Allow up to 2.5% fee on Stripe or accept $150 fee on HubSpot wire transfers. Prioritize matching on invoice reference number in transaction memo."
                className="min-h-[64px] text-xs leading-relaxed"
              />
              {/* Preset Chips */}
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider mr-1">
                  Presets:
                </span>
                {[
                  { label: 'Stripe 2.9%', text: 'Allow up to 2.9% fee on Stripe transactions' },
                  { label: 'HubSpot $150 Wire', text: 'Accept $150 bank fee on HubSpot wire transfers' },
                  { label: 'Strict 0% Fee', text: 'Strict 0% fee tolerance only (zero fee allowed)' },
                  { label: 'Priority Reference Memo', text: 'Prioritize matching exact invoice reference in transaction description' },
                ].map((chip, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setSpecialInstructions((prev) =>
                        prev ? `${prev.trim()}. ${chip.text}.` : `${chip.text}.`
                      )
                    }}
                    className="text-[11px] px-2 py-0.5 rounded-md bg-muted/60 hover:bg-muted text-muted-foreground hover:text-foreground border border-border/70 transition-colors"
                  >
                    + {chip.label}
                  </button>
                ))}
                {specialInstructions && (
                  <button
                    type="button"
                    onClick={() => setSpecialInstructions('')}
                    className="text-[10px] text-rose-500 hover:text-rose-600 px-1.5 py-0.5 ml-auto"
                  >
                    Clear Instructions
                  </button>
                )}
              </div>
            </div>

            {/* Row 2: Fee Cut Percentage & Dollar Limit */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
              {/* Fee Cut Selector */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <Scale className="h-3.5 w-3.5 text-indigo-500" />
                  Expected Fee Cut Tolerance (Layer 1 Check)
                </label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { id: 'auto', label: 'Auto (5% Default)' },
                    { id: '1.0', label: '1.0%' },
                    { id: '1.5', label: '1.5%' },
                    { id: '2.0', label: '2.0%' },
                    { id: '2.5', label: '2.5%' },
                    { id: '3.0', label: '3.0%' },
                    { id: 'custom', label: 'Custom' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFeeCutMode(opt.id as any)}
                      className={`text-xs px-2.5 py-1 rounded-lg border font-medium transition-all ${
                        feeCutMode === opt.id
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                          : 'bg-background hover:bg-muted text-muted-foreground hover:text-foreground border-border'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                {feeCutMode === 'custom' && (
                  <div className="flex items-center gap-2 pt-1">
                    <Input
                      type="number"
                      step="0.1"
                      min="0"
                      max="25"
                      value={customFeePct}
                      onChange={(e) => setCustomFeePct(e.target.value)}
                      placeholder="e.g. 2.25"
                      className="w-24 text-xs h-8"
                    />
                    <span className="text-xs text-muted-foreground">% maximum fee allowance</span>
                  </div>
                )}
              </div>

              {/* Absolute Dollar Ceiling (Layer 2) */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-indigo-500" />
                  Absolute Fee Ceiling (Layer 2 Limit)
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative w-32">
                    <span className="absolute left-2.5 top-2 text-xs text-muted-foreground">$</span>
                    <Input
                      type="number"
                      step="1"
                      min="0"
                      value={maxFeeLimit}
                      onChange={(e) => setMaxFeeLimit(e.target.value)}
                      placeholder="100.00"
                      className="pl-6 text-xs h-8"
                    />
                  </div>
                  <span className="text-[11px] text-muted-foreground leading-tight">
                    Rejects shortfalls &gt; this amount even if percentage is small.
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Balance & Duplicate Match Audit Bar */}
        {auditReport && (
          <div className="pt-3 border-t border-border/60">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3 rounded-xl bg-muted/40 border border-border/80">
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="text-muted-foreground">Invoices Paid Sum:</span>
                  <span className="font-semibold text-foreground font-mono">
                    {formatCurrency(auditReport.total_paid_invoices_amount)}
                  </span>
                </div>
                <div className="text-muted-foreground">vs</div>
                <div className="flex items-center gap-1.5">
                  <span className="text-muted-foreground">Bank Deposits Sum:</span>
                  <span className="font-semibold text-foreground font-mono">
                    {formatCurrency(auditReport.total_matched_transactions_amount)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 pl-2 border-l border-border/80">
                  <span className="text-muted-foreground">Difference:</span>
                  <span
                    className={`font-mono font-bold ${
                      Math.abs(auditReport.paid_vs_matched_difference) < 0.01
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {Math.abs(auditReport.paid_vs_matched_difference) < 0.01
                      ? '$0.00 (Balanced)'
                      : `${formatCurrency(auditReport.paid_vs_matched_difference)} Unbalanced Gap`}
                  </span>
                </div>
              </div>

              {/* Duplicate Match Status & Action */}
              <div className="flex items-center gap-2">
                {auditReport.duplicate_count === 0 ? (
                  <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800 text-xs py-1 px-2.5 gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    <span>0 Duplicate Matches</span>
                  </Badge>
                ) : (
                  <div className="flex items-center gap-2">
                    <Badge variant="destructive" className="text-xs py-1 px-2.5 gap-1 animate-pulse">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      <span>{auditReport.duplicate_count} Duplicate Match Found!</span>
                    </Badge>
                    <Button
                      size="xs"
                      onClick={handleResolveDuplicates}
                      disabled={resolvingDuplicates}
                      className="bg-rose-600 hover:bg-rose-500 text-white text-xs h-7 px-2.5 font-medium shadow-xs gap-1"
                    >
                      {resolvingDuplicates ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Wrench className="h-3 w-3" />
                      )}
                      <span>Auto-Resolve Duplicates</span>
                    </Button>
                  </div>
                )}
              </div>
            </div>

            {/* If duplicates exist, show the detailed alert box */}
            {auditReport.duplicate_matches && auditReport.duplicate_matches.length > 0 && (
              <div className="mt-2.5 p-3 rounded-lg bg-rose-500/10 border border-rose-300 dark:border-rose-900/60 text-xs space-y-2">
                <div className="font-semibold text-rose-800 dark:text-rose-300 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
                    <span>Duplicate Match Alert: Single Bank Transaction mapped to multiple invoices</span>
                  </div>
                  <Button
                    size="xs"
                    onClick={handleResolveDuplicates}
                    disabled={resolvingDuplicates}
                    className="bg-rose-600 hover:bg-rose-500 text-white text-xs h-6 px-2 font-medium"
                  >
                    Fix All Now
                  </Button>
                </div>
                {auditReport.duplicate_matches.map((dup) => (
                  <div key={dup.ledger_id} className="p-2.5 rounded bg-background border border-border/80 space-y-1">
                    <div className="flex items-center justify-between text-foreground font-medium">
                      <span>Ledger ID #{dup.ledger_id} ({formatCurrency(dup.ledger_amount)}) — {dup.ledger_description}</span>
                      <span className="text-rose-600 font-bold">{dup.matched_invoice_ids.length} Duplicate Mappings</span>
                    </div>
                    <div className="text-muted-foreground text-[11px] flex flex-wrap gap-2 pt-1">
                      {dup.matched_invoices.map((inv) => (
                        <span key={inv.id} className="px-2 py-0.5 rounded bg-muted font-mono border border-border/60">
                          Invoice #{inv.id} ({inv.invoice_number || 'INV'} • {formatCurrency(inv.amount)} • {inv.status})
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Card>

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
              className="text-xs opacity-60 hover:opacity-100 p-1"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Latest AI Reconciliation Run Breakdown */}
      {lastReconResult && lastReconResult.details && lastReconResult.details.length > 0 && (
        <Card className="border-border bg-card text-card-foreground shadow-xs">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bot className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                <CardTitle className="text-xs font-bold uppercase tracking-wider text-foreground">
                  Latest AI Reconciliation Outcome Details
                </CardTitle>
              </div>
              <Button
                variant="ghost"
                size="xs"
                onClick={() => setLastReconResult(null)}
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                Dismiss
              </Button>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="space-y-1.5">
              {lastReconResult.details.map((item) => (
                <div
                  key={item.invoice_id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between text-xs p-2.5 rounded-lg bg-muted/40 border border-border/80 gap-2"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-foreground">
                      {item.invoice_number || ('INV-' + String(item.invoice_id).padStart(4, '0'))}
                    </span>
                    <span className="font-medium text-foreground">{item.vendor_name}</span>
                    <span className="text-foreground font-semibold">
                      {formatCurrency(item.amount)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 justify-between sm:justify-end">
                    <span className="text-[11px] text-muted-foreground truncate max-w-xs">
                      {item.notes}
                    </span>
                    <Badge
                      className={
                        item.status === 'paid'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      }
                    >
                      {item.status === 'paid' ? 'Auto-Paid' : 'Flagged Exception'}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* High-Level CFO Statistics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Total Invoices */}
        <Card className="shadow-xs border-border/80">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Total Invoices
            </CardTitle>
            <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600">
              <Building2 className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight">
              {loadingStats ? '—' : stats?.total_invoices ?? 0}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Volume: {stats ? formatCurrency(stats.total_invoice_amount) : '$0.00'}
            </p>
          </CardContent>
        </Card>

        {/* Pending Invoices */}
        <Card className="shadow-xs border-border/80">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Pending Matching
            </CardTitle>
            <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-600">
              <Calendar className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-amber-600 dark:text-amber-400">
              {loadingStats ? '—' : stats?.pending_count ?? 0}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Awaiting next AI reconciliation run
            </p>
          </CardContent>
        </Card>

        {/* Action Required: Exceptions */}
        <Card className="shadow-xs border-border/80">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Review Queue
            </CardTitle>
            <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-rose-600 dark:text-rose-400">
              {loadingStats ? '—' : stats?.exception_count ?? 0}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Exceptions requiring CFO review below
            </p>
          </CardContent>
        </Card>

        {/* Reconciliation Success Rate */}
        <Card className="shadow-xs border-border/80">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Auto-Match Rate
            </CardTitle>
            <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600">
              <Sparkles className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">
              {loadingStats ? '—' : `${stats?.reconciliation_rate_percent.toFixed(1) ?? 0}%`}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {stats?.paid_count ?? 0} invoices paid & reconciled
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Human-in-the-Loop Exceptions Table Section */}
      <Card className="shadow-sm border-border">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-4 gap-2">
          <div>
            <div className="flex items-center gap-2">
              <CardTitle className="text-lg font-bold">Exceptions Review Queue</CardTitle>
              <Badge variant={(stats?.exception_count ?? exceptions.length) > 0 ? 'destructive' : 'secondary'} className="px-2 py-0.5">
                {stats?.exception_count ?? exceptions.length} {(stats?.exception_count ?? exceptions.length) === 1 ? 'Exception' : 'Exceptions'}
              </Badge>
            </div>
            <CardDescription className="text-xs mt-1">
              Invoices with partial payments or unmatched bank ledger entries flagged by SynaptiFi for human sign-off.
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/split-reconciliation">
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs border-indigo-200 dark:border-indigo-900 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 font-medium"
                title="Detect and reconcile multi-transaction split payments"
              >
                <Layers className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                Check Split Payments
              </Button>
            </Link>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {loadingExceptions ? (
            <div className="py-12 flex flex-col items-center justify-center text-muted-foreground">
              <Loader2 className="h-7 w-7 animate-spin mb-2 text-primary" />
              <p className="text-sm font-medium">Loading exception queue...</p>
            </div>
          ) : exceptions.length === 0 ? (
            <div className="py-16 text-center border-t border-border">
              <div className="inline-flex p-3 rounded-full bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 mb-3">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h3 className="text-base font-semibold text-foreground">Zero Unresolved Discrepancies</h3>
              <p className="text-xs text-muted-foreground max-w-md mx-auto mt-1">
                All invoices have either been automatically reconciled or resolved. Trigger reconciliation or add new invoices to evaluate more transactions.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto border-t border-border">
              <Table className="w-full table-fixed min-w-[1180px]">
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-[105px]">ID</TableHead>
                    <TableHead className="w-[185px]">Vendor</TableHead>
                    <TableHead className="w-[110px]">Amount</TableHead>
                    <TableHead className="w-[110px]">Due Date</TableHead>
                    <TableHead className="w-[250px]">AI Discrepancy Note</TableHead>
                    <TableHead className="text-right w-[420px] pr-4">CFO Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleExceptions.map((inv) => {
                    const isProcessing = processingId === inv.id
                    const noteText =
                      inv.reasoning ||
                      inv.resolution_notes ||
                      'Flagged for human review: Discrepancy detected during reconciliation.'

                    return (
                      <TableRow key={inv.id} className="hover:bg-muted/40">
                        <TableCell className="w-[105px] font-mono text-xs font-semibold truncate" title={inv.invoice_number || ('INV-' + String(inv.id).padStart(4, '0'))}>
                          {inv.invoice_number || ('INV-' + String(inv.id).padStart(4, '0'))}
                        </TableCell>
                        <TableCell className="w-[185px] truncate">
                          <div className="flex flex-col truncate">
                            <span className="font-medium text-sm text-foreground truncate" title={inv.vendor_name}>{inv.vendor_name}</span>
                            <span className="text-[11px] text-muted-foreground font-mono truncate" title={inv.vendor_email || 'No email attached'}>
                              {inv.vendor_email || 'No email attached'}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="w-[110px] font-semibold text-sm whitespace-nowrap">
                          {formatCurrency(inv.amount)}
                        </TableCell>
                        <TableCell className="w-[110px] text-xs text-muted-foreground font-mono whitespace-nowrap">
                          {inv.due_date}
                        </TableCell>
                        <TableCell className="w-[250px] max-w-[250px] p-2.5 overflow-hidden">
                          <div className="w-full max-w-[240px] min-w-0 overflow-hidden space-y-1">
                            <div className="flex items-center gap-1.5 w-full min-w-0">
                              <span className="inline-block w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                              <p
                                className="text-[11px] text-amber-800 dark:text-amber-300 font-medium truncate block w-full min-w-0"
                                title={noteText}
                              >
                                {noteText}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setViewingDetailInvoice(inv)}
                              className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 hover:underline transition-colors px-1 py-0.5 rounded bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200/50 dark:border-indigo-800/40 shrink-0"
                            >
                              <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                              <span>View Full Detail</span>
                            </button>
                          </div>
                        </TableCell>
                        <TableCell className="w-[420px] max-w-[420px] text-right pr-4 shrink-0 whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5 w-full">
                            {/* Review Discrepancy & Email Follow-up */}
                            <Button
                              size="xs"
                              variant="outline"
                              onClick={() => handleOpenEmailDialog(inv)}
                              disabled={isProcessing}
                              className="text-[11px] h-7 px-2 border-amber-300 dark:border-amber-700/60 text-amber-800 dark:text-amber-300 bg-amber-50/50 dark:bg-amber-950/30 hover:bg-amber-100 hover:text-amber-900 dark:hover:bg-amber-900/50 shrink-0"
                              title="Review AI discrepancy explanation & send vendor inquiry"
                            >
                              {generatingInvoiceId === inv.id ? (
                                <Loader2 className="h-3 w-3 animate-spin mr-1" />
                              ) : (
                                <Mail className="h-3 w-3 mr-1" />
                              )}
                              <span>Inquire</span>
                            </Button>

                            {/* Accept Partial Match */}
                            <Button
                              size="xs"
                              variant="outline"
                              onClick={() => handleAcceptPartialMatch(inv)}
                              disabled={isProcessing || acceptingPartialId === inv.id}
                              className="text-[11px] h-7 px-2 border-indigo-300 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 bg-indigo-50/40 dark:bg-indigo-950/20 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 font-medium shrink-0"
                              title="Accept partial match and track remaining balance in Active Invoices with Outstanding Partial Balances"
                            >
                              {acceptingPartialId === inv.id ? (
                                <Loader2 className="h-3 w-3 animate-spin mr-1" />
                              ) : (
                                <Percent className="h-3 w-3 mr-1" />
                              )}
                              <span>Accept Partial Match</span>
                            </Button>

                            {/* Direct Approve / Pay */}
                            <Button
                              size="xs"
                              variant="outline"
                              onClick={() => handleInitiateResolution(inv, 'paid')}
                              disabled={isProcessing || acceptingPartialId === inv.id}
                              className="text-[11px] h-7 px-2 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 bg-emerald-50/40 dark:bg-emerald-950/20 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 font-medium shrink-0"
                              title="Approve invoice and mark as reconciled"
                            >
                              <Check className="h-3 w-3 mr-1" />
                              <span>Approve</span>
                            </Button>

                            {/* Direct Reject */}
                            <Button
                              size="xs"
                              variant="outline"
                              onClick={() => handleInitiateResolution(inv, 'rejected')}
                              disabled={isProcessing || acceptingPartialId === inv.id}
                              className="text-[11px] h-7 px-2 border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 bg-rose-50/40 dark:bg-rose-950/20 hover:bg-rose-100 dark:hover:bg-rose-900/40 font-medium shrink-0"
                              title="Reject invoice"
                            >
                              <XCircle className="h-3 w-3 mr-1" />
                              <span>Reject</span>
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}

          {hasMoreExceptions && (
            <div className="p-3 border-t border-border flex justify-center bg-muted/20">
              <Button
                variant="outline"
                size="sm"
                onClick={loadMoreExceptions}
                className="text-xs gap-1.5"
              >
                <span>Load More Exceptions ({exceptions.length - visibleExceptions.length} remaining)</span>
                <ChevronDown className="h-3.5 w-3.5" />
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Resolution Confirmation Modal */}
      {resolvingItem && (
        <Dialog open={true} onOpenChange={() => setResolvingItem(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="text-base font-bold flex items-center gap-2">
                {resolvingItem.action === 'paid' ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                ) : (
                  <XCircle className="h-5 w-5 text-rose-600" />
                )}
                <span>
                  Confirm {resolvingItem.action === 'paid' ? 'Approval & Auto-Pay' : 'Rejection'}
                </span>
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground pt-1">
                You are about to manually resolve Invoice #{resolvingItem.invoice.id} ({resolvingItem.invoice.vendor_name}) for {formatCurrency(resolvingItem.invoice.amount)}.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-2">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">
                  Reviewer Audit Note (Optional)
                </label>
                <Textarea
                  value={resolutionNote}
                  onChange={(e) => setResolutionNote(e.target.value)}
                  placeholder="Add notes for audit compliance..."
                  className="text-xs min-h-[80px]"
                />
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                variant="outline"
                onClick={() => setResolvingItem(null)}
                disabled={processingId !== null}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                onClick={handleConfirmResolution}
                disabled={processingId !== null}
                className={`text-xs font-semibold text-white ${
                  resolvingItem.action === 'paid'
                    ? 'bg-emerald-600 hover:bg-emerald-500'
                    : 'bg-rose-600 hover:bg-rose-500'
                }`}
              >
                {processingId !== null ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                ) : null}
                <span>Confirm {resolvingItem.action === 'paid' ? 'Approval' : 'Rejection'}</span>
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Autonomous Vendor Email Follow-up Modal */}
      {reviewingEmailInvoice && (
        <Dialog open={true} onOpenChange={() => setReviewingEmailInvoice(null)}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle className="text-base font-bold flex items-center gap-2">
                <Mail className="h-5 w-5 text-indigo-600" />
                <span>Vendor Discrepancy Inquiry Dispatch</span>
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground pt-1">
                SynaptiFi has generated a professional inquiry to request documentation or clarification for this discrepancy.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3.5 py-2">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Vendor Email</label>
                <Input
                  value={emailRecipient}
                  onChange={(e) => setEmailRecipient(e.target.value)}
                  placeholder="vendor-ap@company.com"
                  className="text-xs font-mono"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-foreground">Email Draft</label>
                  {generatingEmail && (
                    <span className="text-[11px] text-indigo-600 flex items-center gap-1 font-medium">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Generating AI Draft...
                    </span>
                  )}
                </div>
                <Textarea
                  value={emailDraftText}
                  onChange={(e) => setEmailDraftText(e.target.value)}
                  placeholder="Drafting inquiry message..."
                  className="text-xs font-mono min-h-[160px] leading-relaxed"
                />
              </div>

              {emailConfig && !emailConfig.is_configured && (
                <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs">
                  <span className="font-semibold">Note:</span> Real Gmail is not configured. Dispatched messages will be logged and confirmed via the audit trail.
                </div>
              )}
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                variant="outline"
                onClick={() => setReviewingEmailInvoice(null)}
                disabled={sendingEmail}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                onClick={handleSendVendorEmail}
                disabled={sendingEmail || generatingEmail || !emailDraftText.trim()}
                className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold gap-1.5"
              >
                {sendingEmail ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                <span>Dispatch Email</span>
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Full Detail Modal */}
      {viewingDetailInvoice && (
        <Dialog open={true} onOpenChange={() => setViewingDetailInvoice(null)}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle className="text-base font-bold flex items-center gap-2">
                <AlertCircle className="h-5 w-5 text-amber-500" />
                <span>Invoice #{viewingDetailInvoice.id} Discrepancy Diagnostics</span>
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Autonomous audit breakdown and root-cause analysis.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-2 text-xs">
              <div className="grid grid-cols-2 gap-2 p-3 bg-muted/40 rounded-lg border border-border/70">
                <div>
                  <span className="text-muted-foreground">Vendor:</span>
                  <p className="font-semibold text-foreground">{viewingDetailInvoice.vendor_name}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Invoice Amount:</span>
                  <p className="font-semibold text-foreground">{formatCurrency(viewingDetailInvoice.amount)}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Due Date:</span>
                  <p className="font-mono text-foreground">{viewingDetailInvoice.due_date}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Status:</span>
                  <p className="font-semibold text-amber-600 capitalize">{viewingDetailInvoice.status.replace(/_/g, ' ')}</p>
                </div>
              </div>

              <div className="space-y-1">
                <span className="font-semibold text-foreground">AI Root-Cause Explanation:</span>
                <p className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-lg text-amber-800 dark:text-amber-200 leading-relaxed">
                  {viewingDetailInvoice.reasoning || viewingDetailInvoice.resolution_notes || 'Pending matching bank credit or multi-transaction payment.'}
                </p>
              </div>

              {viewingDetailInvoice.matched_ledger_id && (
                <div className="p-2.5 rounded-lg bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 flex items-center justify-between">
                  <span>Linked Bank Ledger Reference:</span>
                  <span className="font-mono font-bold">#LEDGER-{viewingDetailInvoice.matched_ledger_id}</span>
                </div>
              )}
            </div>

            <DialogFooter className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-3 border-t border-border">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const inv = viewingDetailInvoice
                    setViewingDetailInvoice(null)
                    handleAcceptPartialMatch(inv)
                  }}
                  disabled={acceptingPartialId === viewingDetailInvoice.id}
                  className="text-xs h-8 gap-1.5 border-indigo-300 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 bg-indigo-50/50 dark:bg-indigo-950/30 hover:bg-indigo-100 font-semibold"
                >
                  <Percent className="h-3.5 w-3.5" />
                  <span>Accept Partial Match</span>
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const inv = viewingDetailInvoice
                    setViewingDetailInvoice(null)
                    handleInitiateResolution(inv, 'paid')
                  }}
                  className="text-xs h-8 gap-1.5 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 bg-emerald-50/50 dark:bg-emerald-950/30 hover:bg-emerald-100 font-semibold"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Approve (Mark Paid)</span>
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const inv = viewingDetailInvoice
                    setViewingDetailInvoice(null)
                    handleInitiateResolution(inv, 'rejected')
                  }}
                  className="text-xs h-8 gap-1.5 border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 bg-rose-50/50 dark:bg-rose-950/30 hover:bg-rose-100 font-semibold"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  <span>Reject</span>
                </Button>
              </div>
              <Button
                variant="outline"
                onClick={() => setViewingDetailInvoice(null)}
                className="text-xs h-8"
              >
                Close Diagnostics
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
