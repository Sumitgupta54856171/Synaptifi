import { useState, useEffect, useCallback, useMemo } from 'react'
import { useLocation } from 'react-router-dom'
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { toast } from '@/components/ui/sonner'
import {
  Percent,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
  Landmark,
  FileText,
  Send,
  XCircle,
  Clock,
  DollarSign,
  Info,
  ShieldCheck,
  Check,
} from 'lucide-react'
import {
  scanPartialMatches,
  fetchPartialMatchingStats,
  acceptPartialMatch,
  rejectPartialMatch,
  sendRemainderNotice,
} from '../services/api'
import type {
  PartialMatchCandidate,
  ActivePartialInvoice,
  PartialMatchingStatsResponse,
  BannerNotification,
} from '../types'

export function PartialMatchingPage() {
  const [candidates, setCandidates] = useState<PartialMatchCandidate[]>([])
  const [activeInvoices, setActiveInvoices] = useState<ActivePartialInvoice[]>([])
  const [stats, setStats] = useState<PartialMatchingStatsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [scanning, setScanning] = useState(false)
  const [processingCandidateId, setProcessingCandidateId] = useState<string | null>(null)
  const [notification, setNotification] = useState<BannerNotification | null>(null)

  // Candidate review state
  const [customNotes, setCustomNotes] = useState<Record<string, string>>({})
  const [sendEmailMap, setSendEmailMap] = useState<Record<string, boolean>>({})

  // Search filter
  const [searchQuery, setSearchQuery] = useState('')

  // Reject Modal
  const [rejectModalCandidate, setRejectModalCandidate] = useState<PartialMatchCandidate | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [rejecting, setRejecting] = useState(false)

  // Remainder Notice Modal
  const [noticeInvoice, setNoticeInvoice] = useState<{ id: number; number: string; vendor: string; remaining: number } | null>(null)
  const [noticeMessage, setNoticeMessage] = useState('')
  const [sendingNotice, setSendingNotice] = useState(false)

  const location = useLocation()
  const highlightId = (location.state as any)?.highlightInvoiceId

  // Smooth scroll to Active Invoices with Outstanding Partial Balances if routed here
  useEffect(() => {
    if (window.location.hash === '#active-partial-invoices' || highlightId) {
      const timer = setTimeout(() => {
        const el = document.getElementById('active-partial-invoices')
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }
      }, 350)
      return () => clearTimeout(timer)
    }
  }, [location.hash, highlightId])

  // Currency Formatter
  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val)

  // Date Formatter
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

  // Load partial matching data
  const loadData = useCallback(async (isScan = false) => {
    if (isScan) setScanning(true)
    else setLoading(true)
    setNotification(null)

    try {
      const [scanRes, statsRes] = await Promise.all([
        scanPartialMatches(),
        fetchPartialMatchingStats(),
      ])

      setCandidates(scanRes.candidates)
      setActiveInvoices(scanRes.active_partial_invoices)
      setStats(statsRes)

      // Initialize default send email checkboxes to true
      const emailDefaults: Record<string, boolean> = {}
      scanRes.candidates.forEach((c) => {
        emailDefaults[c.candidate_id] = true
      })
      setSendEmailMap(emailDefaults)

      if (isScan) {
        if (scanRes.candidates.length > 0) {
          toast.success(`Discovered ${scanRes.candidates.length} partial match candidate(s)!`, {
            description: 'AI detected correlated transactions ready for human verification.',
          })
        } else {
          toast.info('Scan Complete', {
            description: 'No new partial payment matches detected at this time.',
          })
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load partial matching data.'
      setNotification({
        type: 'destructive',
        message: msg,
      })
      toast.error('Data Loading Error', { description: msg })
    } finally {
      setLoading(false)
      setScanning(false)
    }
  }, [])

  useEffect(() => {
    loadData(false)
  }, [loadData])

  // Accept Partial Match Handler
  const handleAcceptMatch = async (candidate: PartialMatchCandidate) => {
    setProcessingCandidateId(candidate.candidate_id)
    try {
      const notes = customNotes[candidate.candidate_id] || ''
      const shouldSendEmail = sendEmailMap[candidate.candidate_id] ?? true

      const res = await acceptPartialMatch({
        invoice_id: candidate.invoice_id,
        ledger_id: candidate.ledger_id,
        custom_notes: notes || undefined,
        send_email: shouldSendEmail,
      })

      const successTitle = res.is_fully_paid
        ? `Invoice #${candidate.invoice_number} is now FULLY PAID!`
        : `Partial match accepted for Invoice #${candidate.invoice_number}`

      const subMsg = res.is_fully_paid
        ? `Full balance settled. Reminders marked completed.`
        : `Credited ${formatCurrency(candidate.ledger_amount)}. Outstanding remainder: ${formatCurrency(
            res.remaining_balance
          )}. Active Reminder created.`

      setNotification({
        type: 'success',
        message: successTitle,
        subMessage: subMsg,
      })

      toast.success(successTitle, { description: subMsg })

      // Reload data to refresh active invoices & candidates
      await loadData(false)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to accept partial match.'
      setNotification({
        type: 'destructive',
        message: msg,
      })
      toast.error('Reconciliation Error', { description: msg })
    } finally {
      setProcessingCandidateId(null)
    }
  }

  // Reject Partial Match Handler
  const handleRejectMatch = async () => {
    if (!rejectModalCandidate) return
    setRejecting(true)
    try {
      await rejectPartialMatch({
        invoice_id: rejectModalCandidate.invoice_id,
        ledger_id: rejectModalCandidate.ledger_id,
        reason: rejectReason || undefined,
      })

      toast.info('Partial Match Rejected', {
        description: `Candidate correlation rejected. Bank transaction remains available in ledger.`,
      })

      setRejectModalCandidate(null)
      setRejectReason('')
      await loadData(false)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to reject partial match.'
      toast.error('Rejection Failed', { description: msg })
    } finally {
      setRejecting(false)
    }
  }

  // Send Remainder Notice Handler
  const handleSendNotice = async () => {
    if (!noticeInvoice) return
    setSendingNotice(true)
    try {
      const res = await sendRemainderNotice(noticeInvoice.id, noticeMessage)
      toast.success('Remainder Notice Dispatched', {
        description: res.message || `Sent reminder for ${formatCurrency(noticeInvoice.remaining)} to vendor.`,
      })
      setNoticeInvoice(null)
      setNoticeMessage('')
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to send remainder notice.'
      toast.error('Notice Failed', { description: msg })
    } finally {
      setSendingNotice(false)
    }
  }

  // Filter candidates by search term
  const filteredCandidates = useMemo(() => {
    if (!searchQuery.trim()) return candidates
    const q = searchQuery.toLowerCase()
    return candidates.filter(
      (c) =>
        c.vendor_name.toLowerCase().includes(q) ||
        c.invoice_number.toLowerCase().includes(q) ||
        c.ledger_reference.toLowerCase().includes(q) ||
        c.ledger_description.toLowerCase().includes(q)
    )
  }, [candidates, searchQuery])

  // Filter active invoices by search term
  const filteredActiveInvoices = useMemo(() => {
    if (!searchQuery.trim()) return activeInvoices
    const q = searchQuery.toLowerCase()
    return activeInvoices.filter(
      (inv) =>
        inv.vendor_name.toLowerCase().includes(q) ||
        inv.invoice_number.toLowerCase().includes(q)
    )
  }, [activeInvoices, searchQuery])

  return (
    <div className="workspace-page space-y-8 animate-fade-in pb-16">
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-6">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-teal-500/10 text-teal-600 dark:text-teal-400">
              <Percent className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                  Partial Payment Reconciliation
                </h1>
                <Badge variant="outline" className="bg-teal-500/10 text-teal-600 border-teal-500/20 text-xs font-semibold">
                  Human-in-the-Loop
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground mt-0.5">
                Review and approve partial payments flagged during AI reconciliation, track remaining balances, and automatically schedule vendor reminders.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            onClick={() => loadData(true)}
            disabled={scanning || loading}
            className="gap-2 text-xs font-medium border-border"
          >
            <RefreshCw className={`h-4 w-4 ${scanning ? 'animate-spin' : ''}`} />
            Refresh
          </Button>

          <Button
            onClick={() => loadData(true)}
            disabled={scanning || loading}
            className="bg-teal-600 hover:bg-teal-700 text-white gap-2 font-semibold text-xs shadow-xs"
          >
            {scanning ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Scanning Tranches...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Scan Partial Payments
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Metric Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-card border-border/80 shadow-xs">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Invoices with Partial Paid</p>
              <p className="text-2xl font-bold text-foreground mt-1">
                {loading ? '...' : stats?.partial_invoices_count ?? activeInvoices.length}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">Active partial tranches</p>
            </div>
            <div className="p-2.5 rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400">
              <FileText className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card border-border/80 shadow-xs">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Collected to Date</p>
              <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                {loading ? '...' : formatCurrency(stats?.total_partially_paid ?? 0)}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">Settled partial deposits</p>
            </div>
            <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <DollarSign className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card border-border/80 shadow-xs">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Remaining Balance Due</p>
              <p className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
                {loading ? '...' : formatCurrency(stats?.total_remaining_balance ?? 0)}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">Outstanding at risk</p>
            </div>
            <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <Clock className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card border-border/80 shadow-xs">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Candidates Awaiting Review</p>
              <p className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 mt-1">
                {loading ? '...' : candidates.length}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">AI matches pending approval</p>
            </div>
            <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
              <Sparkles className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter / Search Bar */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Input
            placeholder="Filter candidates or active partial invoices by vendor, invoice #, or transaction memo..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full text-xs h-9 bg-background"
          />
        </div>
      </div>

      {/* SECTION 1: CANDIDATES FOR HUMAN REVIEW */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold tracking-tight text-foreground">
              Partial Match Candidates Awaiting Approval
            </h2>
            <Badge variant="secondary" className="text-xs font-semibold">
              {filteredCandidates.length}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground hidden sm:block">
            Accepting credits the deposit, tracks the remaining balance, and creates an automated Reminder & Alert.
          </p>
        </div>

        {loading ? (
          <Card className="p-12 text-center border-dashed">
            <Loader2 className="h-8 w-8 animate-spin mx-auto text-teal-600 mb-3" />
            <p className="text-sm font-medium text-muted-foreground">
              Scanning active exception invoices and bank deposits for partial matches...
            </p>
          </Card>
        ) : filteredCandidates.length === 0 ? (
          <Card className="p-10 text-center border-dashed bg-card/60">
            <ShieldCheck className="h-10 w-10 text-emerald-500/80 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-foreground">No Pending Partial Candidates</h3>
            <p className="text-xs text-muted-foreground max-w-md mx-auto mt-1">
              All partial payments detected during AI reconciliation have been reviewed, or there are no unallocated deposits matching active invoices.
            </p>
          </Card>
        ) : (
          <div className="space-y-4">
            {filteredCandidates.map((candidate) => {
              const isProcessing = processingCandidateId === candidate.candidate_id
              const proposedPercent = Math.min(100, Math.round(candidate.total_coverage_pct))

              return (
                <Card
                  key={candidate.candidate_id}
                  className="border-border/90 hover:border-teal-500/40 transition-all shadow-xs overflow-hidden"
                >
                  <div className="bg-muted/40 px-5 py-3 border-b border-border/70 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <Badge className="bg-teal-600 text-white font-mono text-xs">
                        Invoice #{candidate.invoice_number}
                      </Badge>
                      <span className="font-semibold text-sm text-foreground">
                        {candidate.vendor_name}
                      </span>
                      <Badge variant="outline" className="text-[11px] font-normal border-border">
                        Due {formatDate(candidate.due_date)}
                      </Badge>
                      {candidate.is_completion && (
                        <Badge className="bg-emerald-600 text-white text-[11px] font-semibold">
                          Completes Remaining Balance
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                        {candidate.confidence}% Match Confidence
                      </span>
                    </div>
                  </div>

                  <CardContent className="p-5 space-y-4">
                    {/* Discrepancy Diagnostics Note */}
                    <div className="p-3 rounded-lg bg-teal-500/5 border border-teal-500/20 text-xs flex items-start gap-2.5">
                      <Info className="h-4 w-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold text-teal-900 dark:text-teal-200">
                          AI Discrepancy Diagnostics:
                        </span>{' '}
                        <span className="text-muted-foreground">{candidate.match_reason}</span>
                      </div>
                    </div>

                    {/* 3-Column Comparison Grid */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
                      {/* Left: Invoice Position */}
                      <div className="p-3.5 rounded-lg bg-background border border-border/70 space-y-2">
                        <p className="font-semibold text-muted-foreground flex items-center gap-1.5">
                          <FileText className="h-3.5 w-3.5 text-teal-600" />
                          Current Status (Before This Payment)
                        </p>
                        <div className="space-y-1 pt-1">
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Total Invoiced:</span>
                            <span className="font-bold text-foreground">
                              {formatCurrency(candidate.total_invoice_amount)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Already Paid / Credited:</span>
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                              {formatCurrency(candidate.already_paid)}
                            </span>
                          </div>
                          <div className="flex justify-between border-t border-border/60 pt-1">
                            <span className="text-muted-foreground">Current Unpaid Balance:</span>
                            <span className="font-bold text-amber-600 dark:text-amber-400">
                              {formatCurrency(candidate.current_remaining_balance)}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Center: Proposed Deposit */}
                      <div className="p-3.5 rounded-lg bg-background border border-border/70 space-y-2">
                        <p className="font-semibold text-muted-foreground flex items-center gap-1.5">
                          <Landmark className="h-3.5 w-3.5 text-indigo-600" />
                          Incoming Deposit #{candidate.ledger_id}
                        </p>
                        <div className="space-y-1 pt-1">
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Deposit Reference:</span>
                            <span className="font-mono font-medium text-foreground">
                              {candidate.ledger_reference}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Transaction Date:</span>
                            <span>{formatDate(candidate.ledger_date)}</span>
                          </div>
                          <div className="flex justify-between border-t border-border/60 pt-1">
                            <span className="text-muted-foreground">Deposit Amount:</span>
                            <span className="font-bold text-teal-600 dark:text-teal-400">
                              +{formatCurrency(candidate.ledger_amount)}
                            </span>
                          </div>
                          <div className="pt-1">
                            <span className="text-[11px] text-muted-foreground line-clamp-1 italic">
                              "{candidate.ledger_description}"
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Right: Outcome Breakdown & Coverage */}
                      <div className="p-3.5 rounded-lg bg-background border border-border/70 space-y-2">
                        <p className="font-semibold text-muted-foreground flex items-center gap-1.5">
                          <Percent className="h-3.5 w-3.5 text-emerald-600" />
                          After You Accept This Deposit
                        </p>
                        <div className="space-y-1 pt-1">
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">New Total Paid:</span>
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">
                              {formatCurrency(candidate.proposed_total_paid)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">New Remaining Balance:</span>
                            <span className="font-bold text-amber-600 dark:text-amber-400">
                              {formatCurrency(candidate.proposed_remaining_balance)}
                            </span>
                          </div>
                          <div className="pt-2">
                            <div className="flex justify-between text-[11px] mb-1 font-medium">
                              <span>Coverage Progress</span>
                              <span className="font-bold text-teal-600 dark:text-teal-400">
                                {proposedPercent}%
                              </span>
                            </div>
                            <div className="w-full bg-slate-200 dark:bg-zinc-800 rounded-full h-2 overflow-hidden">
                              <div
                                className={`h-2 rounded-full transition-all duration-500 ${
                                  candidate.is_completion ? 'bg-emerald-500' : 'bg-teal-500'
                                }`}
                                style={{ width: `${Math.min(100, Math.max(5, proposedPercent))}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Review Controls & Actions */}
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-border/70">
                      <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
                        <Input
                          placeholder="Optional audit notes (e.g. Approved 1st tranche per vendor terms)..."
                          value={customNotes[candidate.candidate_id] || ''}
                          onChange={(e) =>
                            setCustomNotes((prev) => ({
                              ...prev,
                              [candidate.candidate_id]: e.target.value,
                            }))
                          }
                          className="text-xs h-8 sm:max-w-md bg-background"
                        />
                        <label className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={sendEmailMap[candidate.candidate_id] ?? true}
                            onChange={(e) =>
                              setSendEmailMap((prev) => ({
                                ...prev,
                                [candidate.candidate_id]: e.target.checked,
                              }))
                            }
                            className="rounded border-border text-teal-600 focus:ring-teal-500 h-3.5 w-3.5"
                          />
                          Dispatch Remainder Reminder Notice
                        </label>
                      </div>

                      <div className="flex items-center gap-2 justify-end">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setRejectModalCandidate(candidate)
                            setRejectReason('')
                          }}
                          disabled={isProcessing}
                          className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs h-8 gap-1 border-border"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Reject
                        </Button>

                        <Button
                          size="sm"
                          onClick={() => handleAcceptMatch(candidate)}
                          disabled={isProcessing}
                          className="bg-teal-600 hover:bg-teal-700 text-white text-xs h-8 gap-1.5 font-semibold shadow-xs"
                        >
                          {isProcessing ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              Applying...
                            </>
                          ) : (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              Accept Partial Match
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </div>

      {/* SECTION 2: ACTIVE PARTIALLY-PAID INVOICES TRACKER */}
      <div className="space-y-4 pt-4" id="active-partial-invoices">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">
              Active Invoices with Outstanding Partial Balances
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Invoices where partial payments were credited and automated reminders remain scheduled for the remaining balance.
            </p>
          </div>
          <Badge variant="outline" className="text-xs font-semibold">
            {filteredActiveInvoices.length} Active
          </Badge>
        </div>

        {filteredActiveInvoices.length === 0 ? (
          <Card className="p-8 text-center border-dashed bg-card/40">
            <p className="text-xs text-muted-foreground">
              No active invoices with pending partial balances.
            </p>
          </Card>
        ) : (
          <Card className="border-border/80 shadow-xs overflow-hidden">
            <Table>
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead className="text-xs font-semibold">Invoice #</TableHead>
                  <TableHead className="text-xs font-semibold">Vendor</TableHead>
                  <TableHead className="text-xs font-semibold text-right">Invoiced Total</TableHead>
                  <TableHead className="text-xs font-semibold text-right">Paid to Date</TableHead>
                  <TableHead className="text-xs font-semibold text-right">Remaining Balance</TableHead>
                  <TableHead className="text-xs font-semibold">Progress</TableHead>
                  <TableHead className="text-xs font-semibold">Due Date</TableHead>
                  <TableHead className="text-xs font-semibold">Status</TableHead>
                  <TableHead className="text-xs font-semibold text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredActiveInvoices.map((inv) => {
                  const percent = Math.min(
                    100,
                    Math.round((inv.already_paid / Math.max(1, inv.total_amount)) * 100)
                  )
                  const isHighlighted = highlightId === inv.invoice_id
                  return (
                    <TableRow
                      key={inv.invoice_id}
                      className={`transition-colors ${
                        isHighlighted
                          ? 'bg-indigo-50/90 dark:bg-indigo-950/50 border-l-4 border-l-indigo-600 font-medium'
                          : 'hover:bg-muted/30'
                      }`}
                    >
                      <TableCell className="font-mono text-xs font-semibold">
                        #{inv.invoice_number}
                      </TableCell>
                      <TableCell className="text-xs font-medium text-foreground">
                        {inv.vendor_name}
                      </TableCell>
                      <TableCell className="text-xs font-semibold text-right text-foreground">
                        {formatCurrency(inv.total_amount)}
                      </TableCell>
                      <TableCell className="text-xs font-semibold text-right text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(inv.already_paid)}
                      </TableCell>
                      <TableCell className="text-xs font-bold text-right text-amber-600 dark:text-amber-400">
                        {formatCurrency(inv.remaining_balance)}
                      </TableCell>
                      <TableCell className="w-36">
                        <div className="space-y-1">
                          <div className="flex justify-between text-[10px] text-muted-foreground">
                            <span>{percent}%</span>
                          </div>
                          <div className="w-full bg-slate-200 dark:bg-zinc-800 rounded-full h-1.5 overflow-hidden">
                            <div
                              className="h-1.5 rounded-full bg-teal-500"
                              style={{ width: `${Math.min(100, Math.max(5, percent))}%` }}
                            />
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                        {formatDate(inv.due_date)}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className="text-[11px] bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20"
                        >
                          Partial Balance
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setNoticeInvoice({
                              id: inv.invoice_id,
                              number: inv.invoice_number,
                              vendor: inv.vendor_name,
                              remaining: inv.remaining_balance,
                            })
                          }
                          className="h-7 px-2.5 text-xs gap-1 border-border hover:bg-teal-50 dark:hover:bg-teal-950/30 text-teal-700 dark:text-teal-300"
                        >
                          <Send className="h-3 w-3" />
                          Send Reminder
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>

      {/* How Autonomous Partial Matching Operates Card */}
      <Card className="bg-gradient-to-br from-teal-500/5 to-indigo-500/5 border-border/80">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-teal-600" />
            Autonomous Partial Payment Lifecycle
          </CardTitle>
          <CardDescription className="text-xs">
            How Synaptifi handles multi-tranche settlements seamlessly with core AI reconciliation:
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-muted-foreground">
          <div className="p-3 rounded-lg bg-background/80 border border-border/60 space-y-1">
            <p className="font-semibold text-foreground">1. Autonomous Detection</p>
            <p>
              When a received deposit is less than the invoice total, AI flags it as an exception with partial payment diagnostics without failing the reconciliation run.
            </p>
          </div>
          <div className="p-3 rounded-lg bg-background/80 border border-border/60 space-y-1">
            <p className="font-semibold text-foreground">2. Human Review & Alerts</p>
            <p>
              Reviewers accept the correlation. The system credits the transaction, computes remaining balance, creates an active Reminder, logs an Alert, and notifies the vendor.
            </p>
          </div>
          <div className="p-3 rounded-lg bg-background/80 border border-border/60 space-y-1">
            <p className="font-semibold text-foreground">3. Full Completion Approval</p>
            <p>
              Subsequent deposits continue to match against the remaining balance. Once 100% of the invoice is covered, it transitions to fully 'paid' and closes reminders.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Modal: Reject Partial Match */}
      <Dialog open={!!rejectModalCandidate} onOpenChange={(open) => !open && setRejectModalCandidate(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">Reject Partial Match Candidate</DialogTitle>
            <DialogDescription className="text-xs">
              Rejecting this correlation leaves Bank Ledger #{rejectModalCandidate?.ledger_id} (
              {formatCurrency(rejectModalCandidate?.ledger_amount || 0)}) available for matching elsewhere.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2 text-xs">
            <label className="font-medium text-foreground">Reason for Rejection (Optional)</label>
            <Input
              placeholder="e.g. Deposit belongs to a different project or vendor..."
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              className="text-xs"
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setRejectModalCandidate(null)}
              disabled={rejecting}
              className="text-xs"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleRejectMatch}
              disabled={rejecting}
              className="text-xs gap-1.5"
            >
              {rejecting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              Confirm Rejection
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal: Send Remainder Notice */}
      <Dialog open={!!noticeInvoice} onOpenChange={(open) => !open && setNoticeInvoice(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">Send Remainder Payment Notice</DialogTitle>
            <DialogDescription className="text-xs">
              Dispatch an official reminder statement to {noticeInvoice?.vendor} for the outstanding balance of{' '}
              <span className="font-semibold text-amber-600">
                {formatCurrency(noticeInvoice?.remaining || 0)}
              </span>{' '}
              on Invoice #{noticeInvoice?.number}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2 text-xs">
            <label className="font-medium text-foreground">Custom Message to Vendor (Optional)</label>
            <textarea
              rows={3}
              placeholder="e.g. Please remit the remaining balance by Friday to ensure accounts stay current..."
              value={noticeMessage}
              onChange={(e) => setNoticeMessage(e.target.value)}
              className="w-full text-xs p-2.5 rounded-md border border-border bg-background focus:outline-none focus:ring-1 focus:ring-teal-500"
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setNoticeInvoice(null)}
              disabled={sendingNotice}
              className="text-xs"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleSendNotice}
              disabled={sendingNotice}
              className="bg-teal-600 hover:bg-teal-700 text-white text-xs gap-1.5"
            >
              {sendingNotice ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              Send Remainder Email
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
