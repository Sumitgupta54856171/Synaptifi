import { useEffect, useState, useCallback, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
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
import { toast } from '@/components/ui/sonner'
import {
  PlusCircle,
  FileText,
  Clock,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Search,
  Loader2,
  Filter,
  ExternalLink,
  Calendar,
  Bell,
  Mail,
  Send,
  Sparkles,
  UserCheck,
  Percent,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import {
  fetchInvoices,
  createInvoice,
  processPaymentTermsReminders,
  sendInvoiceOverdueReminders,
  resolveException,
  acceptExceptionPartialMatch,
} from '../services/api'
import type { Invoice, InvoiceStatusType } from '../types'
import { InvoiceUpload } from '../components/InvoiceUpload'
import { useLazyLoad } from '../hooks/useLazyLoad'

function getTodayString(): string {
  return new Date().toISOString().split('T')[0]
}

function addDays(dateStr: string, days: number): string {
  if (!dateStr) return ''
  try {
    const parts = dateStr.split('-')
    if (parts.length === 3) {
      const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]))
      d.setDate(d.getDate() + days)
      const y = d.getFullYear()
      const m = String(d.getMonth() + 1).padStart(2, '0')
      const day = String(d.getDate()).padStart(2, '0')
      return `${y}-${m}-${day}`
    }
  } catch {
    // fallback
  }
  return dateStr
}

export function InvoicesPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [loading, setLoading] = useState(true)
  const [viewingInvoiceDetail, setViewingInvoiceDetail] = useState<Invoice | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [searchTerm, setSearchTerm] = useState('')
  const [scanningTerms, setScanningTerms] = useState(false)
  const [dispatchingId, setDispatchingId] = useState<number | null>(null)

  // Form states with Payment Terms automation
  const [aiReconciliationScheduled, setAiReconciliationScheduled] = useState<boolean>(false)
  const [vendorName, setVendorName] = useState('')
  const [amount, setAmount] = useState('')
  const [invoiceDate, setInvoiceDate] = useState<string>(() => getTodayString())
  const [paymentTermsDays, setPaymentTermsDays] = useState<number>(30)
  const [dueDate, setDueDate] = useState<string>(() => addDays(getTodayString(), 30))
  const [formError, setFormError] = useState<string | null>(null)
  const [formSuccess, setFormSuccess] = useState<string | null>(null)
  const [resolvingId, setResolvingId] = useState<number | null>(null)
  const navigate = useNavigate()
  const [acceptingPartialId, setAcceptingPartialId] = useState<number | null>(null)

  // Auto-calculated reconciliation date = due_date + 1 day
  const reconciliationDate = useMemo(() => {
    if (!aiReconciliationScheduled || !dueDate) return ''
    return addDays(dueDate, 1)
  }, [aiReconciliationScheduled, dueDate])

  const loadInvoices = useCallback(async () => {
    setLoading(true)
    try {
      const data = await fetchInvoices(statusFilter, 5000)
      setInvoices(data)
    } catch (err: unknown) {
      console.error('Failed to load invoices:', err)
      const msg = err instanceof Error ? err.message : 'Could not fetch invoices'
      toast.error('Invoice Sync Error', {
        description: msg,
      })
    } finally {
      setLoading(false)
    }
  }, [statusFilter])

  useEffect(() => {
    loadInvoices()
  }, [loadInvoices])

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    setFormSuccess(null)

    if (!vendorName.trim()) {
      const err = 'Please enter a vendor name.'
      setFormError(err)
      toast.error(err)
      return
    }
    const numAmount = parseFloat(amount)
    if (isNaN(numAmount) || numAmount <= 0) {
      const err = 'Please enter a valid invoice amount greater than $0.00.'
      setFormError(err)
      toast.error(err)
      return
    }
    if (!dueDate) {
      const err = 'Please select a due date.'
      setFormError(err)
      toast.error(err)
      return
    }

    setSubmitting(true)
    try {
      const newInvoice = await createInvoice({
        vendor_name: vendorName.trim(),
        amount: Math.round(numAmount * 100) / 100,
        ai_reconciliation_scheduled: aiReconciliationScheduled,
        invoice_date: aiReconciliationScheduled ? invoiceDate : undefined,
        payment_terms_days: aiReconciliationScheduled ? paymentTermsDays : undefined,
        due_date: dueDate,
      })

      const successMsg = aiReconciliationScheduled
        ? `Created Invoice #${newInvoice.id} (${newInvoice.vendor_name}, $${newInvoice.amount.toFixed(2)}) with Net ${paymentTermsDays}d terms! Reconciliation scheduled on ${addDays(dueDate, 1)}.`
        : `Created General Invoice #${newInvoice.id} (${newInvoice.vendor_name}, $${newInvoice.amount.toFixed(2)}) for standard immediate reconciliation.`
      setFormSuccess(successMsg)
      toast.success('Invoice Created', {
        description: successMsg,
      })
      setVendorName('')
      setAmount('')
      const today = getTodayString()
      setInvoiceDate(today)
      setPaymentTermsDays(30)
      setDueDate(addDays(today, 30))
      await loadInvoices()
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Failed to create invoice.'
      setFormError(errMsg)
      toast.error('Creation Failed', {
        description: errMsg,
      })
    } finally {
      setSubmitting(false)
    }
  }

  const handleResolveException = async (invoiceId: number, action: 'paid' | 'rejected') => {
    const targetInv = invoices.find((i) => i.id === invoiceId)
    if (targetInv && targetInv.status === 'paid' && action === 'paid') {
      const invLabel = targetInv.invoice_number || `INV-${targetInv.id}`
      toast.error('Invoice Already Paid', {
        description: `Invoice #${invoiceId} (${invLabel}) is already marked as PAID.`,
      })
      return
    }
    setResolvingId(invoiceId)
    try {
      await resolveException(invoiceId, action, `Manually resolved as ${action.toUpperCase()} by human review.`)
      toast.success(`Invoice ${action === 'paid' ? 'Approved' : 'Rejected'}`, {
        description: `Invoice #${invoiceId} marked as ${action.toUpperCase()}. No payment terms or scheduler assigned.`,
      })
      await loadInvoices()
      if (viewingInvoiceDetail && viewingInvoiceDetail.id === invoiceId) {
        setViewingInvoiceDetail((prev) =>
          prev
            ? {
                ...prev,
                status: action,
                ai_reconciliation_scheduled: false,
                reconciliation_date: null,
                payment_terms_days: null,
                resolution_notes: `Human Review (${action.toUpperCase()}): Manually resolved by user.`,
              }
            : null
        )
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to resolve invoice.'
      toast.error('Resolution Failed', { description: msg })
    } finally {
      setResolvingId(null)
    }
  }

  const handleAcceptPartialMatch = async (invoiceId: number) => {
    setAcceptingPartialId(invoiceId)
    try {
      const res = await acceptExceptionPartialMatch(invoiceId, 'Accepted partial match from Invoices Page')
      toast.success('Partial Match Accepted', {
        description: `Invoice #${invoiceId} credited $${res.already_paid.toFixed(2)}. Remaining balance: $${res.remaining_balance.toFixed(2)}. Navigating to Partial Matching tracker...`,
      })
      setViewingInvoiceDetail(null)
      await loadInvoices()
      navigate('/partial-matching#active-partial-invoices', {
        state: { highlightInvoiceId: invoiceId },
      })
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to accept partial match'
      toast.error('Partial Match Failed', { description: msg })
    } finally {
      setAcceptingPartialId(null)
    }
  }

  const handleRunPaymentTermsCheck = async () => {
    setScanningTerms(true)
    try {
      const res = await processPaymentTermsReminders()
      toast.success('Payment Terms Scan Complete', {
        description: `Evaluated ${res.processed_count} invoice(s). Dispatched ${res.reminders_dispatched} reminder notice(s) to user & vendors.`,
      })
      await loadInvoices()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to process payment terms scan.'
      toast.error('Payment Terms Scan Failed', { description: msg })
    } finally {
      setScanningTerms(false)
    }
  }

  const handleSendInvoiceReminders = async (invoiceId: number) => {
    setDispatchingId(invoiceId)
    try {
      await sendInvoiceOverdueReminders(invoiceId)
      toast.success('Overdue Notices Dispatched', {
        description: `Dispatched payment reminder email to user & vendor for Invoice #${invoiceId}.`,
      })
      await loadInvoices()
      if (viewingInvoiceDetail && viewingInvoiceDetail.id === invoiceId) {
        setViewingInvoiceDetail((prev) =>
          prev
            ? {
                ...prev,
                reminder_sent_at: new Date().toISOString(),
                vendor_reminder_sent_at: new Date().toISOString(),
              }
            : null
        )
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to send overdue reminders.'
      toast.error('Dispatch Failed', { description: msg })
    } finally {
      setDispatchingId(null)
    }
  }

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(val)
  }

  const formatDate = (dateStr: string) => {
    if (!dateStr) return 'N/A'
    const parts = dateStr.split('-')
    if (parts.length === 3) {
      return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    }
    return dateStr
  }

  const getStatusBadge = (status: InvoiceStatusType) => {
    switch (status) {
      case 'paid':
        return (
          <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 gap-1 font-medium">
            <CheckCircle2 className="h-3 w-3" /> Paid
          </Badge>
        )
      case 'pending':
        return (
          <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30 gap-1 font-medium">
            <Clock className="h-3 w-3" /> Pending
          </Badge>
        )
      case 'exception_human_review':
        return (
          <Badge variant="destructive" className="gap-1 font-medium">
            <AlertTriangle className="h-3 w-3" /> Exception
          </Badge>
        )
      case 'rejected':
        return (
          <Badge variant="outline" className="text-muted-foreground gap-1 font-medium">
            <XCircle className="h-3 w-3" /> Rejected
          </Badge>
        )
      default:
        return <Badge variant="secondary">{status}</Badge>
    }
  }

  const filteredInvoices = useMemo(() => {
    if (!searchTerm.trim()) return invoices
    const term = searchTerm.toLowerCase()
    return invoices.filter(
      (inv) =>
        inv.vendor_name.toLowerCase().includes(term) ||
        (inv.invoice_number && inv.invoice_number.toLowerCase().includes(term)) ||
        String(inv.id).includes(term) ||
        (inv.resolution_notes && inv.resolution_notes.toLowerCase().includes(term))
    )
  }, [invoices, searchTerm])

  // Scroll-based progressive lazy loading
  const {
    visibleItems: visibleInvoices,
    hasMore: hasMoreInvoices,
    isLoadingMore: loadingMoreInvoices,
    sentinelRef: invoicesSentinelRef,
    visibleCount: visibleInvoicesCount,
    totalCount: totalInvoicesCount,
    loadMore: loadMoreInvoices,
    loadAll: loadAllInvoices,
  } = useLazyLoad(filteredInvoices, {
    batchSize: 15,
    stepSize: 10,
    resetKey: `${statusFilter}-${searchTerm}`,
  })

  return (
    <div className="workspace-page space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Vendor Invoices</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Upload invoice files for automated AI extraction or manually register vendor invoices into the autonomous pipeline.
        </p>
      </div>

      {/* AI Vision & Document Extraction Section */}
      <InvoiceUpload onUploadSuccess={loadInvoices} />

      {/* Form Card: Add New Invoice */}
      <Card className="shadow-sm border-border">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-md bg-primary/10 text-primary">
              <PlusCircle className="h-4 w-4" />
            </div>
            <CardTitle className="text-base font-bold">Add New Invoice</CardTitle>
          </div>
          <CardDescription className="text-xs">
            Enter the vendor and billing details. Invoices will start in <strong className="text-foreground">pending</strong> status until matched by the AI reconciliation engine.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateInvoice} className="space-y-4">
            {/* Scheduler Mode Toggle */}
            <div className="p-3 bg-muted/30 rounded-xl border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <label htmlFor="ai-scheduler-checkbox" className="text-xs font-bold text-foreground cursor-pointer flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-primary" />
                    AI Reconciliation Scheduler
                  </label>
                  <Badge variant={aiReconciliationScheduled ? "default" : "secondary"} className="text-[10px] font-mono">
                    {aiReconciliationScheduled ? "Enabled (Payment Terms Active)" : "Disabled (General Invoice)"}
                  </Badge>
                </div>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  {aiReconciliationScheduled
                    ? "Payment terms enabled. Scheduled reconciliation activates on due date + 1 day. Unmatched items route to Exception Review Queue."
                    : "General invoice with standard immediate AI reconciliation without scheduled delays."}
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  id="ai-scheduler-checkbox"
                  type="checkbox"
                  checked={aiReconciliationScheduled}
                  onChange={(e) => setAiReconciliationScheduled(e.target.checked)}
                  className="sr-only peer"
                  disabled={submitting}
                />
                <div className="w-9 h-5 bg-muted peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary border border-input"></div>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">
                  Vendor Name <span className="text-rose-500">*</span>
                </label>
                <Input
                  type="text"
                  placeholder="e.g. AWS Cloud Services, Stripe, Datadog"
                  value={vendorName}
                  onChange={(e) => setVendorName(e.target.value)}
                  disabled={submitting}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">
                  Amount (USD) <span className="text-rose-500">*</span>
                </label>
                <Input
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  disabled={submitting}
                  required
                />
              </div>

              {aiReconciliationScheduled ? (
                <>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">
                      Invoice Date <span className="text-rose-500">*</span>
                    </label>
                    <Input
                      type="date"
                      value={invoiceDate}
                      onChange={(e) => {
                        const newInvDate = e.target.value
                        setInvoiceDate(newInvDate)
                        if (newInvDate) {
                          setDueDate(addDays(newInvDate, paymentTermsDays))
                        }
                      }}
                      disabled={submitting}
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-foreground">
                        Payment Terms
                      </label>
                      <span className="text-[10px] text-muted-foreground font-mono">
                        Net {paymentTermsDays}d
                      </span>
                    </div>
                    <select
                      className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                      value={paymentTermsDays}
                      onChange={(e) => {
                        const terms = parseInt(e.target.value, 10) || 30
                        setPaymentTermsDays(terms)
                        if (invoiceDate) {
                          setDueDate(addDays(invoiceDate, terms))
                        }
                      }}
                      disabled={submitting}
                    >
                      <option value={15}>Net 15 Days</option>
                      <option value={30}>Net 30 Days (Standard)</option>
                      <option value={45}>Net 45 Days</option>
                      <option value={60}>Net 60 Days</option>
                      <option value={90}>Net 90 Days</option>
                    </select>
                  </div>
                </>
              ) : (
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-semibold text-foreground">
                    Due Date <span className="text-rose-500">*</span>
                  </label>
                  <Input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    disabled={submitting}
                    required
                  />
                </div>
              )}
            </div>

            {/* Live Pipeline / Details Banner */}
            {aiReconciliationScheduled ? (
              <div className="p-3 bg-muted/40 rounded-xl border border-border flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-3 text-muted-foreground">
                  <div className="flex items-center gap-1.5">
                    <Calendar className="h-4 w-4 text-indigo-500" />
                    <span>
                      Due Date: <strong className="text-foreground font-mono">{dueDate || '—'}</strong>
                    </span>
                  </div>
                  <span className="text-muted-foreground/40">•</span>
                  <div className="flex items-center gap-1.5">
                    <Clock className="h-4 w-4 text-amber-500" />
                    <span>
                      Reconciliation Date: <strong className="text-amber-600 dark:text-amber-400 font-mono">{reconciliationDate || '—'}</strong>
                      <span className="text-[10px] text-muted-foreground ml-1">(due_date + 1 day)</span>
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground font-medium">
                  <Sparkles className="h-3.5 w-3.5 text-cyan-500" />
                  <span>Automated alerts activate on reconciliation date; unfulfilled items route to Exception Queue</span>
                </div>
              </div>
            ) : (
              <div className="p-3 bg-muted/20 rounded-xl border border-border/80 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 text-muted-foreground text-[11px]">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  <span>General Invoice: Standard immediate AI reconciliation. No scheduled terms delay.</span>
                </div>
                <Badge variant="outline" className="text-[10px] font-mono">
                  Due: {dueDate || '—'}
                </Badge>
              </div>
            )}

            {formError && (
              <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">{formError}</p>
            )}
            {formSuccess && (
              <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                {formSuccess}
              </p>
            )}

            <div className="flex justify-end">
              <Button type="submit" disabled={submitting} className="h-9 px-4 gap-2 text-xs font-semibold">
                {submitting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Creating Invoice...
                  </>
                ) : (
                  <>
                    <PlusCircle className="h-3.5 w-3.5" />
                    Submit Invoice
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Invoices List Table */}
      <Card className="shadow-sm border-border">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-4 gap-3">
          <div>
            <div className="flex items-center gap-2">
              <CardTitle className="text-base font-bold">All Invoices</CardTitle>
              <Badge variant="secondary" className="px-2 py-0.5 text-xs">
                {filteredInvoices.length} Total
              </Badge>
            </div>
            <CardDescription className="text-xs mt-0.5">
              Comprehensive invoice register with payment terms, automated reconciliation dates, and reminder tracking.
            </CardDescription>
          </div>

          {/* Search, Terms Check Trigger, and Filters */}
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="outline"
              size="sm"
              disabled={scanningTerms || loading}
              onClick={handleRunPaymentTermsCheck}
              className="h-8 text-xs px-3 gap-1.5 border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 font-semibold shadow-xs"
              title="Scan invoices past reconciliation date (due_date + 1 day) and dispatch reminders"
            >
              {scanningTerms ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Checking Terms...
                </>
              ) : (
                <>
                  <Bell className="h-3.5 w-3.5 text-amber-500" />
                  Check Payment Terms & Reminders
                </>
              )}
            </Button>

            <div className="relative w-full sm:w-44">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Search vendor..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8 h-8 text-xs"
              />
            </div>

            <div className="flex items-center gap-1 bg-muted/60 p-0.5 rounded-lg border border-border overflow-x-auto max-w-full">
              <Filter className="h-3 w-3 text-muted-foreground ml-1.5 shrink-0" />
              {['all', 'pending', 'paid', 'exception_human_review', 'rejected'].map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-2 py-1 rounded-md text-[11px] font-medium transition shrink-0 ${
                    statusFilter === st
                      ? 'bg-background text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {st === 'exception_human_review'
                    ? 'Exceptions'
                    : st.charAt(0).toUpperCase() + st.slice(1)}
                </button>
              ))}
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center text-muted-foreground">
              <Loader2 className="h-7 w-7 animate-spin mb-2 text-primary" />
              <p className="text-sm font-medium">Loading invoices...</p>
            </div>
          ) : filteredInvoices.length === 0 ? (
            <div className="py-14 px-4 text-center">
              <FileText className="h-9 w-9 text-muted-foreground/50 mx-auto mb-2" />
              <p className="text-sm font-medium text-foreground">No invoices found</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {searchTerm || statusFilter !== 'all'
                  ? 'Try clearing your search or status filter.'
                  : 'Add a new invoice above to get started.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="w-full table-fixed min-w-[850px]">
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead className="w-[12%]">Invoice #</TableHead>
                    <TableHead className="w-[16%]">Vendor Name</TableHead>
                    <TableHead className="w-[11%]">Amount</TableHead>
                    <TableHead className="w-[18%]">Payment Terms & Dates</TableHead>
                    <TableHead className="w-[11%]">Status</TableHead>
                    <TableHead className="w-[13%]">Terms Guard</TableHead>
                    <TableHead className="w-[10%]">Matched Ledger</TableHead>
                    <TableHead className="w-[9%] text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleInvoices.map((inv) => {
                    const reconDateStr = inv.reconciliation_date || addDays(inv.due_date, 1)
                    const today = getTodayString()
                    const isPastRecon = today >= reconDateStr

                    return (
                      <TableRow key={inv.id} className="hover:bg-muted/30" title={inv.resolution_notes || inv.reasoning || undefined}>
                        <TableCell className="font-mono text-xs font-semibold truncate" title={inv.invoice_number || ('INV-' + String(inv.id).padStart(4, '0'))}>
                          {inv.invoice_number || ('INV-' + String(inv.id).padStart(4, '0'))}
                        </TableCell>
                        <TableCell className="font-medium text-foreground truncate" title={inv.vendor_name}>
                          {inv.vendor_name}
                        </TableCell>
                        <TableCell className="font-semibold text-foreground whitespace-nowrap">
                          {formatCurrency(inv.amount)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {inv.status === 'exception_human_review' ? (
                            <div className="flex flex-col gap-0.5">
                              <Badge variant="outline" className="border-amber-500/40 text-amber-700 dark:text-amber-300 bg-amber-500/10 text-[10px] font-semibold w-fit">
                                Human Review
                              </Badge>
                              <span className="text-[10px] text-muted-foreground">Awaiting approval</span>
                            </div>
                          ) : inv.status === 'paid' ? (
                            <div className="flex flex-col gap-0.5">
                              <Badge variant="outline" className="border-emerald-500/30 text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 text-[10px] font-semibold w-fit">
                                Reconciled
                              </Badge>
                              <span className="text-[10px] text-muted-foreground">Paid</span>
                            </div>
                          ) : inv.ai_reconciliation_scheduled && inv.reconciliation_date ? (
                            <div className="flex flex-col gap-0.5">
                              <div className="flex items-center gap-1.5">
                                <Badge variant="outline" className="text-[10px] py-0 px-1 font-mono font-semibold bg-muted/60">
                                  Net {inv.payment_terms_days || 30}d
                                </Badge>
                                <span className="text-[11px] text-muted-foreground whitespace-nowrap">
                                  Due: <strong className="text-foreground">{formatDate(inv.due_date)}</strong>
                                </span>
                              </div>
                              <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                                <Clock className="w-2.5 h-2.5 text-amber-500" />
                                Recon: {formatDate(inv.reconciliation_date)}
                              </span>
                            </div>
                          ) : (
                            <div className="flex flex-col gap-0.5">
                              <Badge variant="secondary" className="text-[10px] font-medium w-fit">
                                General Invoice
                              </Badge>
                              <span className="text-[10px] text-muted-foreground">Due: {formatDate(inv.due_date)}</span>
                            </div>
                          )}
                        </TableCell>
                        <TableCell>{getStatusBadge(inv.status)}</TableCell>
                        <TableCell className="whitespace-nowrap">
                          {inv.status === 'paid' ? (
                            <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 gap-1 text-[10px] font-medium">
                              <CheckCircle2 className="h-3 w-3" /> Reconciled
                            </Badge>
                          ) : inv.status === 'exception_human_review' ? (
                            <Badge variant="destructive" className="gap-1 text-[10px] font-medium" title="In Exception Review Queue. Human approval or rejection required.">
                              <AlertTriangle className="h-3 w-3" /> Exception Queue
                            </Badge>
                          ) : inv.ai_reconciliation_scheduled && inv.reconciliation_date ? (
                            !isPastRecon ? (
                              <Badge variant="outline" className="border-cyan-500/30 text-cyan-700 dark:text-cyan-300 bg-cyan-500/10 gap-1 text-[10px] font-medium" title="Within payment terms. Automatic overdue reconciliation and reminders activate on reconciliation date.">
                                <Clock className="h-3 w-3 text-cyan-500" /> Within Terms
                              </Badge>
                            ) : inv.reminder_sent_at || inv.vendor_reminder_sent_at ? (
                              <Badge variant="outline" className="border-emerald-500/40 text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 gap-1 text-[10px] font-medium" title="Automated payment reminders dispatched to user and vendor">
                                <Mail className="h-3 w-3 text-emerald-500" /> Reminders Sent
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="border-rose-500/40 text-rose-700 dark:text-rose-300 bg-rose-500/10 gap-1 text-[10px] font-medium" title="Payment terms exceeded. Due for reconciliation.">
                                <AlertTriangle className="h-3 w-3 text-rose-500" /> Recon Due
                              </Badge>
                            )
                          ) : (
                            <Badge variant="outline" className="text-muted-foreground border-border text-[10px] font-medium" title="General invoice with standard immediate reconciliation pipeline">
                              General
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-xs font-mono whitespace-nowrap">
                          {inv.matched_ledger_id ? (
                            <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                              TXN-{String(inv.matched_ledger_id).padStart(4, '0')}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setViewingInvoiceDetail(inv)}
                              className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                              title="View Full Detail"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </Button>
                            {inv.status === 'exception_human_review' && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setViewingInvoiceDetail(inv)}
                                className="h-7 px-2 text-[10px] font-semibold text-rose-600 dark:text-rose-400 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 gap-1"
                                title="Review Exception (Human Decision)"
                              >
                                <UserCheck className="h-3 w-3" />
                                <span className="hidden xl:inline">Review</span>
                              </Button>
                            )}
                            {inv.status === 'pending' && inv.ai_reconciliation_scheduled && isPastRecon && (
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={dispatchingId === inv.id}
                                onClick={() => handleSendInvoiceReminders(inv.id)}
                                className="h-7 px-2 text-[10px] font-semibold text-amber-600 dark:text-amber-400 hover:text-amber-700 hover:bg-amber-50 dark:hover:bg-amber-950/40 gap-1"
                                title="Dispatch automated reminder email to user & vendor now"
                              >
                                {dispatchingId === inv.id ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Send className="h-3 w-3" />
                                )}
                                <span className="hidden xl:inline">Notice</span>
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>

              {/* Lazy Loading Sentinel Bar */}
              <div
                ref={invoicesSentinelRef}
                className="p-3 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-muted-foreground bg-muted/20"
              >
                <div className="flex items-center gap-2">
                  {loadingMoreInvoices && <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />}
                  <span>
                    Showing {visibleInvoicesCount} of {totalInvoicesCount}{' '}
                    {totalInvoicesCount === 1 ? 'invoice' : 'invoices'}
                  </span>
                </div>
                {hasMoreInvoices ? (
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-muted-foreground hidden md:inline">
                      Auto-loading on scroll
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={loadingMoreInvoices}
                      onClick={loadMoreInvoices}
                      className="h-7 text-xs px-2.5"
                    >
                      {loadingMoreInvoices ? (
                        <>
                          <Loader2 className="h-3 w-3 animate-spin mr-1" />
                          Loading...
                        </>
                      ) : (
                        'Load More (+10)'
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={loadAllInvoices}
                      className="h-7 text-xs px-2.5 text-primary hover:text-primary hover:bg-primary/10"
                    >
                      Show All ({totalInvoicesCount})
                    </Button>
                  </div>
                ) : totalInvoicesCount > 0 ? (
                  <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    All invoices loaded
                  </span>
                ) : null}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Invoice Detail & Audit Remarks Modal */}
      {viewingInvoiceDetail && (
        <Dialog open={true} onOpenChange={() => setViewingInvoiceDetail(null)}>
          <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400">
                  <FileText className="h-4 w-4" />
                </span>
                <DialogTitle className="text-base font-bold">
                  Invoice & Reconciliation Details
                </DialogTitle>
              </div>
              <DialogDescription className="text-xs text-muted-foreground">
                Audit trail, resolution notes, and vendor billing status for Invoice #{viewingInvoiceDetail.invoice_number || viewingInvoiceDetail.id}.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 bg-muted/40 rounded-xl border border-border/80">
                <div>
                  <span className="text-muted-foreground">Invoice #:</span>
                  <p className="font-mono font-semibold text-foreground">
                    {viewingInvoiceDetail.invoice_number || ('INV-' + String(viewingInvoiceDetail.id).padStart(4, '0'))}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">Vendor:</span>
                  <p className="font-semibold text-foreground truncate">{viewingInvoiceDetail.vendor_name}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Amount:</span>
                  <p className="font-semibold text-foreground">{formatCurrency(viewingInvoiceDetail.amount)}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Status:</span>
                  <div className="mt-0.5">{getStatusBadge(viewingInvoiceDetail.status)}</div>
                </div>
              </div>

              {/* Conditional Block based on Invoice Status and Scheduler */}
              {viewingInvoiceDetail.status === 'exception_human_review' ? (
                <div className="p-3.5 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50/40 dark:bg-rose-950/20 space-y-3">
                  <div className="flex items-center justify-between border-b border-rose-200/60 dark:border-rose-800/60 pb-2">
                    <span className="font-bold text-rose-800 dark:text-rose-200 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                      Exception Review Queue (Human Action Required)
                    </span>
                    <Badge variant="destructive" className="text-[10px] font-semibold">
                      Human Review Only
                    </Badge>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    This invoice is currently in the Exception Review Queue. Payment terms schedules and automated AI reconciliation dates are deactivated. Human intervention is required to approve or reject this invoice.
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={resolvingId === viewingInvoiceDetail.id || acceptingPartialId === viewingInvoiceDetail.id}
                      onClick={() => handleAcceptPartialMatch(viewingInvoiceDetail.id)}
                      className="h-8 text-xs gap-1.5 border-indigo-300 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 bg-indigo-50/50 dark:bg-indigo-950/30 hover:bg-indigo-100 font-semibold shadow-xs"
                    >
                      {acceptingPartialId === viewingInvoiceDetail.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Percent className="h-3.5 w-3.5" />
                      )}
                      Accept Partial Match
                    </Button>
                    <Button
                      size="sm"
                      disabled={resolvingId === viewingInvoiceDetail.id || acceptingPartialId === viewingInvoiceDetail.id}
                      onClick={() => handleResolveException(viewingInvoiceDetail.id, 'paid')}
                      className="h-8 text-xs gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-xs"
                    >
                      {resolvingId === viewingInvoiceDetail.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      Approve Invoice (Mark Paid)
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={resolvingId === viewingInvoiceDetail.id}
                      onClick={() => handleResolveException(viewingInvoiceDetail.id, 'rejected')}
                      className="h-8 text-xs gap-1.5 border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-semibold shadow-xs"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject Invoice
                    </Button>
                  </div>
                </div>
              ) : viewingInvoiceDetail.ai_reconciliation_scheduled ? (
                /* Payment Terms & Automated Reconciliation Pipeline */
                <div className="p-3.5 rounded-xl border border-border/80 bg-muted/30 space-y-2.5">
                  <div className="flex items-center justify-between border-b border-border/60 pb-2">
                    <span className="font-bold text-foreground flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-amber-500" />
                      Payment Terms & Reconciliation Schedule
                    </span>
                    <Badge variant="outline" className="text-[10px] font-mono font-semibold">
                      Net {viewingInvoiceDetail.payment_terms_days || 30} Days
                    </Badge>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                    <div className="p-2 bg-background rounded-lg border border-border">
                      <span className="text-muted-foreground block text-[10px]">Invoice Issue Date</span>
                      <strong className="text-foreground font-mono">
                        {formatDate(viewingInvoiceDetail.invoice_date || viewingInvoiceDetail.created_at?.split('T')[0] || '')}
                      </strong>
                    </div>
                    <div className="p-2 bg-background rounded-lg border border-border">
                      <span className="text-muted-foreground block text-[10px]">Payment Due Date</span>
                      <strong className="text-foreground font-mono">
                        {formatDate(viewingInvoiceDetail.due_date)}
                      </strong>
                    </div>
                    <div className="p-2 bg-background rounded-lg border border-border">
                      <span className="text-muted-foreground block text-[10px]">Reconciliation Date (+1d)</span>
                      <strong className="text-amber-600 dark:text-amber-400 font-mono">
                        {formatDate(viewingInvoiceDetail.reconciliation_date || addDays(viewingInvoiceDetail.due_date, 1))}
                      </strong>
                    </div>
                  </div>

                  {/* Automated Reminders Status */}
                  <div className="pt-2 border-t border-border/60 space-y-1.5 text-[11px]">
                    <span className="font-semibold text-foreground flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-indigo-500" />
                      Automated Reminders Status
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                      <div className="p-2 bg-background rounded-lg border border-border flex items-center justify-between">
                        <span className="text-muted-foreground">User Reminder Email:</span>
                        <span className="font-medium text-foreground">
                          {viewingInvoiceDetail.reminder_sent_at ? (
                            <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" /> Sent ({formatDate(viewingInvoiceDetail.reminder_sent_at)})
                            </span>
                          ) : (
                            <span className="text-muted-foreground">Pending overdue check</span>
                          )}
                        </span>
                      </div>
                      <div className="p-2 bg-background rounded-lg border border-border flex items-center justify-between">
                        <span className="text-muted-foreground">Vendor Overdue Notice:</span>
                        <span className="font-medium text-foreground">
                          {viewingInvoiceDetail.vendor_reminder_sent_at ? (
                            <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" /> Dispatched ({formatDate(viewingInvoiceDetail.vendor_reminder_sent_at)})
                            </span>
                          ) : (
                            <span className="text-muted-foreground">Pending overdue check</span>
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl border border-border/80 bg-muted/30 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <span className="font-semibold text-foreground flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-muted-foreground" />
                      General Invoice Configuration
                    </span>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      Immediate standard AI reconciliation. No scheduled payment terms or delay period applied.
                    </p>
                  </div>
                  <Badge variant="secondary" className="text-[10px] font-mono shrink-0">
                    Due: {formatDate(viewingInvoiceDetail.due_date)}
                  </Badge>
                </div>
              )}

              {viewingInvoiceDetail.matched_ledger_id && (
                <div className="p-2.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 flex items-center justify-between">
                  <span className="font-medium">Matched Bank Ledger Record:</span>
                  <span className="font-mono font-bold">#TXN-{String(viewingInvoiceDetail.matched_ledger_id).padStart(4, '0')}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <span className="font-semibold text-foreground">AI Reasoning & Resolution Notes:</span>
                <div className="p-3 bg-muted/60 border border-border/80 rounded-xl text-foreground font-sans text-xs leading-relaxed whitespace-pre-wrap">
                  {viewingInvoiceDetail.resolution_notes || viewingInvoiceDetail.reasoning || 'No specific audit remarks recorded.'}
                </div>
              </div>
            </div>

            <DialogFooter className="flex flex-row items-center justify-between gap-2">
              <div>
                {viewingInvoiceDetail.status === 'pending' && viewingInvoiceDetail.ai_reconciliation_scheduled && viewingInvoiceDetail.reconciliation_date && getTodayString() >= viewingInvoiceDetail.reconciliation_date && (
                  <Button
                    size="sm"
                    disabled={dispatchingId === viewingInvoiceDetail.id}
                    onClick={() => handleSendInvoiceReminders(viewingInvoiceDetail.id)}
                    className="h-8 text-xs gap-1.5 bg-amber-600 hover:bg-amber-700 text-white font-semibold"
                  >
                    {dispatchingId === viewingInvoiceDetail.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    Dispatch Overdue Reminders Now
                  </Button>
                )}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setViewingInvoiceDetail(null)}
                className="text-xs h-8"
              >
                Close View
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
