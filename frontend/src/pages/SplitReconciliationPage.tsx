import { useState, useEffect, useCallback } from 'react'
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
import { toast } from '@/components/ui/sonner'
import {
  Layers,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
  Landmark,
  ArrowRight,
  UploadCloud,
  FileText,
  Calendar,
  ChevronDown,
  ChevronUp,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import {
  scanMultiTransactionMatches,
  applyMultiTransactionMatch,
  fetchExceptions,
  fetchLedger,
} from '../services/api'
import type {
  MultiMatchCandidate,
  MultiMatchScanResponse,
  Invoice,
  BankLedger,
  BannerNotification,
} from '../types'
import { BankStatementUpload } from '../components/BankStatementUpload'

export function SplitReconciliationPage() {
  const [candidates, setCandidates] = useState<MultiMatchCandidate[]>([])
  const [exceptions, setExceptions] = useState<Invoice[]>([])
  const [unmatchedLedgers, setUnmatchedLedgers] = useState<BankLedger[]>([])
  const [scanning, setScanning] = useState(false)
  const [loadingData, setLoadingData] = useState(true)
  const [applyingInvoiceId, setApplyingInvoiceId] = useState<number | null>(null)
  const [showUploadModal, setShowUploadModal] = useState(false)
  const [notification, setNotification] = useState<BannerNotification | null>(null)
  const [auditNotes, setAuditNotes] = useState<Record<number, string>>({})
  const [expandedCandidates, setExpandedCandidates] = useState<Record<number, boolean>>({})

  // Format currency
  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val)

  // Format date
  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    } catch {
      return dateStr
    }
  }

  // Load initial exceptions and unmatched ledger count
  const loadInitialData = useCallback(async () => {
    setLoadingData(true)
    try {
      const [excData, ledgerData] = await Promise.all([
        fetchExceptions(),
        fetchLedger(false), // only unmatched
      ])
      setExceptions(excData)
      setUnmatchedLedgers(ledgerData)
    } catch (err: unknown) {
      console.error('Failed to load initial data:', err)
    } finally {
      setLoadingData(false)
    }
  }, [])

  useEffect(() => {
    loadInitialData()
  }, [loadInitialData])

  // Run Multi-Transaction Scan
  const handleScanMatches = async () => {
    setScanning(true)
    setNotification(null)
    try {
      const res: MultiMatchScanResponse = await scanMultiTransactionMatches()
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
          subMessage: 'Review the breakdown below and click Combine & Reconcile.',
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
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Multi-transaction scan failed.'
      setNotification({
        type: 'destructive',
        message: errMsg,
      })
      toast.error('Scan Error', {
        description: errMsg,
      })
    } finally {
      setScanning(false)
    }
  }

  // Auto scan on first mount once data loads if exceptions exist
  useEffect(() => {
    if (!loadingData && exceptions.length > 0 && unmatchedLedgers.length >= 2 && candidates.length === 0) {
      handleScanMatches()
    }
  }, [loadingData, exceptions.length, unmatchedLedgers.length])

  // Apply Multi-Match
  const handleApplyMatch = async (candidate: MultiMatchCandidate) => {
    setApplyingInvoiceId(candidate.invoice_id)
    try {
      const ledgerIds = candidate.transactions.map((t) => t.id)
      const userNote = auditNotes[candidate.invoice_id] || ''

      const res = await applyMultiTransactionMatch(candidate.invoice_id, ledgerIds, userNote)

      const invCode = candidate.invoice_number || ('INV-' + String(candidate.invoice_id).padStart(4, '0'))
      const successTitle = `Successfully reconciled Invoice ${invCode} (${candidate.vendor_name})!`
      const successSub = `Combined ${ledgerIds.length} split transactions totaling ${formatCurrency(
        res.reconciled_amount
      )}.`

      setNotification({
        type: 'success',
        message: successTitle,
        subMessage: successSub,
      })
      toast.success('Split Reconciliation Applied', {
        description: successSub,
      })

      // Remove candidate from list
      setCandidates((prev) => prev.filter((c) => c.invoice_id !== candidate.invoice_id))
      // Refresh exceptions and ledger
      loadInitialData()
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Failed to apply multi-transaction match.'
      setNotification({
        type: 'destructive',
        message: errMsg,
      })
      toast.error('Reconciliation Failed', {
        description: errMsg,
      })
    } finally {
      setApplyingInvoiceId(null)
    }
  }

  const toggleExpand = (invoiceId: number) => {
    setExpandedCandidates((prev) => ({
      ...prev,
      [invoiceId]: !prev[invoiceId],
    }))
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

      {/* Page Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-6">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
              <Layers className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                Multi-Transaction Reconciliation
              </h1>
              <p className="text-sm text-muted-foreground mt-0.5">
                Automatically detect when a single invoice was settled across multiple split bank deposits (e.g. $500 + $300 + $200 = $1,000).
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            onClick={() => setShowUploadModal(!showUploadModal)}
            className="gap-1.5 text-xs font-medium border-border"
          >
            <UploadCloud className="h-4 w-4 text-muted-foreground" />
            {showUploadModal ? 'Hide Upload' : 'Upload Bank Statement'}
          </Button>

          <Button
            onClick={handleScanMatches}
            disabled={scanning}
            className="bg-indigo-600 hover:bg-indigo-700 text-white gap-2 font-semibold text-xs shadow-xs"
          >
            {scanning ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Scanning Combinations...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Scan for Split Matches
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Quick Summary Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="bg-card border-border/80">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Pending Exceptions</p>
              <p className="text-2xl font-bold text-foreground mt-1">{exceptions.length}</p>
            </div>
            <div className="p-2.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <AlertCircle className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card border-border/80">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Unmatched Bank Transactions</p>
              <p className="text-2xl font-bold text-foreground mt-1">{unmatchedLedgers.length}</p>
            </div>
            <div className="p-2.5 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
              <Landmark className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card border-border/80">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Discovered Split Matches</p>
              <p className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 mt-1">
                {candidates.length}
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
              <Layers className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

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
                loadInitialData()
                handleScanMatches()
              }}
            />
          </CardContent>
        </Card>
      )}

      {/* Split Payment Candidates Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-foreground">
              Discovered Multi-Transaction Combinations
            </h2>
            <Badge variant="outline" className="font-mono text-xs">
              {candidates.length} Candidate{candidates.length !== 1 ? 's' : ''}
            </Badge>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={loadInitialData}
            disabled={loadingData || scanning}
            className="text-xs gap-1 text-muted-foreground hover:text-foreground"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`} />
            Refresh Data
          </Button>
        </div>

        {scanning ? (
          <Card className="p-12 text-center border-dashed border-border flex flex-col items-center justify-center gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
            <p className="text-sm font-semibold text-foreground">
              Combinatorial AI Agent Scanning Bank Ledger...
            </p>
            <p className="text-xs text-muted-foreground max-w-md">
              Evaluating combinations of 2, 3, 4, and 5 split bank transactions against all unresolved invoice amounts.
            </p>
          </Card>
        ) : candidates.length === 0 ? (
          <Card className="p-12 text-center border-dashed border-border flex flex-col items-center justify-center gap-3 bg-muted/10">
            <div className="h-12 w-12 rounded-full bg-muted/60 flex items-center justify-center text-muted-foreground">
              <Layers className="h-6 w-6" />
            </div>
            <div>
              <p className="text-base font-semibold text-foreground">No Split Payment Matches Found</p>
              <p className="text-xs text-muted-foreground max-w-lg mt-1">
                Either all invoices are already matched 1-to-1, or remaining transactions in the bank ledger do not form an exact matching sum for any exception invoice.
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleScanMatches}
                className="text-xs gap-1.5"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Scan Again
              </Button>
              <Button
                size="sm"
                onClick={() => setShowUploadModal(true)}
                className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs gap-1.5"
              >
                <UploadCloud className="h-3.5 w-3.5" />
                Upload New Transactions
              </Button>
            </div>
          </Card>
        ) : (
          <div className="space-y-6">
            {/* Safety Policy Notice: Human Approval Mandatory */}
            <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs flex items-start gap-3 text-amber-950 dark:text-amber-200">
              <ShieldAlert className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Human Authorization Mandatory for Split Payments</p>
                <p className="text-muted-foreground mt-0.5 leading-relaxed">
                  Autonomous policy strictly prohibits automatically combining and approving multiple payments. The AI has identified and verified candidate combinations below—please review and click <strong>Approve & Reconcile</strong> to execute.
                </p>
              </div>
            </div>

            {candidates.map((candidate) => {
              const isExpanded = expandedCandidates[candidate.invoice_id] ?? true
              const isApplying = applyingInvoiceId === candidate.invoice_id

              return (
                <Card
                  key={candidate.invoice_id}
                  className="overflow-hidden border-border/80 shadow-xs hover:border-indigo-300 dark:hover:border-indigo-800 transition-all"
                >
                  {/* Candidate Header Bar */}
                  <div className="p-4 bg-muted/30 border-b border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                      <Badge className="bg-indigo-600 text-white font-mono text-xs px-2.5 py-0.5">
                        Multi-Match Found ({candidate.transactions.length} Transactions)
                      </Badge>
                      <Badge variant="outline" className="bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30 text-xs font-semibold gap-1">
                        <ShieldAlert className="h-3 w-3" /> Requires Human Approval
                      </Badge>
                      <span className="font-bold text-sm text-foreground">
                        {candidate.vendor_name}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        Invoice {candidate.invoice_number || ('INV-' + String(candidate.invoice_id).padStart(4, '0'))}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <span className="text-xs text-muted-foreground block">Required Amount</span>
                        <span className="text-sm font-bold text-foreground">
                          {formatCurrency(candidate.invoice_amount)}
                        </span>
                      </div>

                      <div className="h-8 w-px bg-border hidden sm:block" />

                      <div className="text-right">
                        <span className="text-xs text-muted-foreground block">Combined Deposits</span>
                        <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(candidate.combined_amount)}
                        </span>
                      </div>

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => toggleExpand(candidate.invoice_id)}
                        className="h-8 w-8 p-0"
                      >
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  </div>

                  {/* Expandable Breakdown Body */}
                  {isExpanded && (
                    <CardContent className="p-6 space-y-6">
                      {/* AI Reasoning Notice */}
                      <div className="p-3 rounded-lg bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200/50 dark:border-indigo-900/50 text-xs flex items-start gap-2.5">
                        <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                        <div className="flex-1">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-indigo-900 dark:text-indigo-200">
                              AI Split Match Detection ({Math.round(candidate.confidence_score * 100)}% Confidence)
                            </span>
                            {candidate.difference === 0 ? (
                              <Badge variant="outline" className="text-[10px] text-emerald-600 border-emerald-300">
                                Exact Sum Match ($0.00 Diff)
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-[10px] text-amber-600 border-amber-300">
                                Wire Fee Deduction: ${candidate.difference.toFixed(2)}
                              </Badge>
                            )}
                          </div>
                          <p className="text-muted-foreground mt-1 leading-relaxed">
                            {candidate.reasoning}
                          </p>
                        </div>
                      </div>

                      {/* Visual 1-to-Many Mapping Cards */}
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                        {/* Left: Invoice Box */}
                        <div className="lg:col-span-4 p-4 rounded-xl border border-border bg-card shadow-2xs space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                              <FileText className="h-3.5 w-3.5 text-indigo-500" />
                              Single Invoice
                            </span>
                            <Badge variant="outline" className="font-mono text-[10px]">
                              {candidate.invoice_number || ('INV-' + String(candidate.invoice_id).padStart(4, '0'))}
                            </Badge>
                          </div>
                          <div>
                            <p className="font-bold text-base text-foreground">{candidate.vendor_name}</p>
                            <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                              <Calendar className="h-3 w-3" /> Due: {formatDate(candidate.due_date)}
                            </p>
                          </div>
                          <div className="pt-2 border-t border-border flex items-center justify-between">
                            <span className="text-xs text-muted-foreground">Invoice Total</span>
                            <span className="text-base font-bold text-foreground">
                              {formatCurrency(candidate.invoice_amount)}
                            </span>
                          </div>
                        </div>

                        {/* Center: Connective Arrow */}
                        <div className="lg:col-span-1 flex flex-col items-center justify-center py-2 lg:py-0">
                          <div className="h-8 w-8 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                            <ArrowRight className="h-4 w-4 hidden lg:block" />
                            <ChevronDown className="h-4 w-4 lg:hidden" />
                          </div>
                          <span className="text-[10px] font-bold text-muted-foreground mt-1">
                            = SUM OF
                          </span>
                        </div>

                        {/* Right: Multiple Transactions List */}
                        <div className="lg:col-span-7 space-y-2">
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center justify-between px-1">
                            <span className="flex items-center gap-1.5">
                              <Landmark className="h-3.5 w-3.5 text-emerald-500" />
                              Combined Bank Deposits ({candidate.transactions.length} records)
                            </span>
                            <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                              Total: {formatCurrency(candidate.combined_amount)}
                            </span>
                          </div>

                          <div className="rounded-xl border border-border overflow-hidden bg-card">
                            <Table>
                              <TableHeader>
                                <TableRow className="bg-muted/40 hover:bg-muted/40 text-[11px]">
                                  <TableHead className="w-16">ID</TableHead>
                                  <TableHead className="w-24">Date</TableHead>
                                  <TableHead>Transaction Memo</TableHead>
                                  <TableHead className="text-right w-28">Amount</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {candidate.transactions.map((tx) => (
                                  <TableRow key={tx.id} className="text-xs hover:bg-muted/20">
                                    <TableCell className="font-mono text-muted-foreground text-[11px]">
                                      #{tx.id}
                                    </TableCell>
                                    <TableCell className="text-muted-foreground text-[11px]">
                                      {formatDate(tx.transaction_date)}
                                    </TableCell>
                                    <TableCell className="font-medium text-foreground">
                                      {tx.description}
                                    </TableCell>
                                    <TableCell className="text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                                      {formatCurrency(tx.received_amount)}
                                    </TableCell>
                                  </TableRow>
                                ))}
                              </TableBody>
                            </Table>
                          </div>
                        </div>
                      </div>

                      {/* Reviewer Note & Reconcile Button */}
                      <div className="pt-4 border-t border-border flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                        <div className="flex-1 max-w-md">
                          <input
                            type="text"
                            placeholder="Optional CFO resolution note (e.g. Verified split tranche wire)..."
                            value={auditNotes[candidate.invoice_id] || ''}
                            onChange={(e) =>
                              setAuditNotes((prev) => ({
                                ...prev,
                                [candidate.invoice_id]: e.target.value,
                              }))
                            }
                            className="w-full text-xs px-3 py-1.5 rounded-lg border border-input bg-background focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
                          />
                        </div>

                        <div className="flex items-center justify-end gap-2.5">
                          <Button
                            size="sm"
                            disabled={isApplying}
                            onClick={() => handleApplyMatch(candidate)}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2 font-semibold text-xs h-9 px-4 shadow-xs"
                          >
                            {isApplying ? (
                              <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                Reconciling...
                              </>
                            ) : (
                              <>
                                <ShieldCheck className="h-4 w-4" />
                                Approve & Reconcile {candidate.invoice_number || ('INV-' + String(candidate.invoice_id).padStart(4, '0'))}
                              </>
                            )}
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  )}
                </Card>
              )
            })}
          </div>
        )}
      </div>

      {/* Informational Footer Section */}
      <Card className="border-border/60 bg-muted/20">
        <CardContent className="p-4 flex items-start gap-3 text-xs text-muted-foreground">
          <Sparkles className="h-4 w-4 text-indigo-500 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-foreground">How Multi-Transaction Reconciliation Works: </span>
            The agent uses combinatorial subset-sum optimization combined with vendor name and acronym matching. It scans through unallocated deposits in the bank ledger to locate sets of 2 to 5 partial payments whose sum equals the total invoiced amount, allowing accounts payable teams to easily resolve tranche, milestone, and split payments.
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
