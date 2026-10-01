import { Link } from 'react-router-dom'
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  FileText,
  Clock,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ExternalLink,
  UserCheck,
  Send,
  Loader2,
  Mail,
  Percent,
} from 'lucide-react'
import type { Invoice, InvoiceStatusType } from '../../types'
import { useLazyLoad } from '../../hooks/useLazyLoad'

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

function formatCurrency(val: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(val)
}

function formatDate(dateStr: string) {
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

export function getInvoiceStatusBadge(status: InvoiceStatusType) {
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
    case 'partial_payment':
      return (
        <Badge className="bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30 gap-1 font-medium">
          <Percent className="h-3 w-3" /> Partial Payment
        </Badge>
      )
    default:
      return <Badge variant="secondary">{status}</Badge>
  }
}

interface InvoiceTableProps {
  invoices: Invoice[]
  loading: boolean
  statusFilter: string
  searchTerm: string
  dispatchingId: number | null
  onViewDetail: (inv: Invoice) => void
  onSendReminders: (id: number) => void
}

export function InvoiceTable({
  invoices,
  loading,
  statusFilter,
  searchTerm,
  dispatchingId,
  onViewDetail,
  onSendReminders,
}: InvoiceTableProps) {
  const {
    visibleItems: visibleInvoices,
    hasMore: hasMoreInvoices,
    isLoadingMore: loadingMoreInvoices,
    sentinelRef: invoicesSentinelRef,
    visibleCount: visibleInvoicesCount,
    totalCount: totalInvoicesCount,
    loadMore: loadMoreInvoices,
    loadAll: loadAllInvoices,
  } = useLazyLoad(invoices, {
    batchSize: 15,
    stepSize: 10,
    resetKey: `${statusFilter}-${searchTerm}`,
  })

  if (loading) {
    return (
      <div className="py-12 flex flex-col items-center justify-center text-muted-foreground">
        <Loader2 className="h-7 w-7 animate-spin mb-2 text-primary" />
        <p className="text-sm font-medium">Loading invoices...</p>
      </div>
    )
  }

  if (invoices.length === 0) {
    return (
      <div className="py-14 px-4 text-center">
        <FileText className="h-9 w-9 text-muted-foreground/50 mx-auto mb-2" />
        <p className="text-sm font-medium text-foreground">No invoices found</p>
        <p className="text-xs text-muted-foreground mt-0.5">
          {searchTerm || statusFilter !== 'all'
            ? 'Try clearing your search or status filter.'
            : 'Add a new invoice above to get started.'}
        </p>
      </div>
    )
  }

  return (
    <div className="overflow-x-auto">
      <Table className="w-full table-fixed min-w-[800px]">
        <TableHeader>
          <TableRow className="bg-muted/40 hover:bg-muted/40">
            <TableHead className="w-[12%] text-xs">Invoice #</TableHead>
            <TableHead className="w-[16%] text-xs">Vendor Name</TableHead>
            <TableHead className="w-[11%] text-xs">Amount</TableHead>
            <TableHead className="w-[18%] text-xs hidden sm:table-cell">Payment Terms & Dates</TableHead>
            <TableHead className="w-[11%] text-xs">Status</TableHead>
            <TableHead className="w-[13%] text-xs hidden md:table-cell">Terms Guard</TableHead>
            <TableHead className="w-[10%] text-xs hidden lg:table-cell">Matched Ledger</TableHead>
            <TableHead className="w-[9%] text-xs text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {visibleInvoices.map((inv) => {
            const reconDateStr = inv.reconciliation_date || addDays(inv.due_date, 1)
            const today = getTodayString()
            const isPastRecon = today >= reconDateStr

            return (
              <TableRow
                key={inv.id}
                className="hover:bg-muted/30"
                title={inv.resolution_notes || inv.reasoning || undefined}
              >
                <TableCell
                  className="font-mono text-xs font-semibold truncate"
                  title={inv.invoice_number || 'INV-' + String(inv.id).padStart(4, '0')}
                >
                  {inv.invoice_number || 'INV-' + String(inv.id).padStart(4, '0')}
                </TableCell>
                <TableCell className="font-medium text-foreground truncate" title={inv.vendor_name}>
                  {inv.vendor_name}
                </TableCell>
                <TableCell className="font-semibold text-foreground whitespace-nowrap">
                  {formatCurrency(inv.amount)}
                </TableCell>
                <TableCell className="whitespace-nowrap hidden sm:table-cell">
                  {inv.status === 'exception_human_review' ? (
                    <div className="flex flex-col gap-0.5">
                      <Badge
                        variant="outline"
                        className="border-amber-500/40 text-amber-700 dark:text-amber-300 bg-amber-500/10 text-[10px] font-semibold w-fit"
                      >
                        Human Review
                      </Badge>
                      <span className="text-[10px] text-muted-foreground">Awaiting approval</span>
                    </div>
                  ) : inv.status === 'partial_payment' ? (
                    <div className="flex flex-col gap-0.5">
                      <Badge
                        variant="outline"
                        className="border-indigo-500/40 text-indigo-700 dark:text-indigo-300 bg-indigo-500/10 text-[10px] font-semibold w-fit"
                      >
                        Partial Payment
                      </Badge>
                      <span className="text-[10px] text-muted-foreground">Due: {formatDate(inv.due_date)}</span>
                    </div>
                  ) : inv.status === 'paid' ? (
                    <div className="flex flex-col gap-0.5">
                      <Badge
                        variant="outline"
                        className="border-emerald-500/30 text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 text-[10px] font-semibold w-fit"
                      >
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
                <TableCell>{getInvoiceStatusBadge(inv.status)}</TableCell>
                <TableCell className="whitespace-nowrap hidden md:table-cell">
                  {inv.status === 'paid' ? (
                    <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 gap-1 text-[10px] font-medium">
                      <CheckCircle2 className="h-3 w-3" /> Reconciled
                    </Badge>
                  ) : inv.status === 'partial_payment' ? (
                    <Badge
                      variant="outline"
                      className="border-indigo-500/40 text-indigo-700 dark:text-indigo-300 bg-indigo-500/10 gap-1 text-[10px] font-medium"
                      title="Partial payment identified. Awaiting review or remainder settlement."
                    >
                      <Percent className="h-3 w-3 text-indigo-500" /> Partial Active
                    </Badge>
                  ) : inv.status === 'exception_human_review' ? (
                    <Badge
                      variant="destructive"
                      className="gap-1 text-[10px] font-medium"
                      title="In Exception Review Queue. Human approval or rejection required."
                    >
                      <AlertTriangle className="h-3 w-3" /> Exception Queue
                    </Badge>
                  ) : inv.ai_reconciliation_scheduled && inv.reconciliation_date ? (
                    !isPastRecon ? (
                      <Badge
                        variant="outline"
                        className="border-cyan-500/30 text-cyan-700 dark:text-cyan-300 bg-cyan-500/10 gap-1 text-[10px] font-medium"
                        title="Within payment terms. Automatic overdue reconciliation and reminders activate on reconciliation date."
                      >
                        <Clock className="h-3 w-3 text-cyan-500" /> Within Terms
                      </Badge>
                    ) : inv.reminder_sent_at || inv.vendor_reminder_sent_at ? (
                      <Badge
                        variant="outline"
                        className="border-emerald-500/40 text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 gap-1 text-[10px] font-medium"
                        title="Automated payment reminders dispatched to user and vendor"
                      >
                        <Mail className="h-3 w-3 text-emerald-500" /> Reminders Sent
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="border-rose-500/40 text-rose-700 dark:text-rose-300 bg-rose-500/10 gap-1 text-[10px] font-medium"
                        title="Payment terms exceeded. Due for reconciliation."
                      >
                        <AlertTriangle className="h-3 w-3 text-rose-500" /> Recon Due
                      </Badge>
                    )
                  ) : (
                    <Badge
                      variant="outline"
                      className="text-muted-foreground border-border text-[10px] font-medium"
                      title="General invoice with standard immediate reconciliation pipeline"
                    >
                      General
                    </Badge>
                  )}
                </TableCell>
                <TableCell className="text-xs font-mono whitespace-nowrap hidden lg:table-cell">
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
                      onClick={() => onViewDetail(inv)}
                      className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                      title="View Full Detail"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Button>
                    {inv.status === 'partial_payment' && (
                      <Link to="/partial-matching" state={{ highlightInvoiceId: inv.id }}>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 gap-1 cursor-pointer"
                          title="Review Partial Match & Manage Balance"
                        >
                          <Percent className="h-3 w-3" />
                          <span className="hidden sm:inline">Partial Match</span>
                        </Button>
                      </Link>
                    )}
                    {inv.status === 'exception_human_review' && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onViewDetail(inv)}
                        className="h-7 px-2 text-[10px] font-semibold text-rose-600 dark:text-rose-400 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 gap-1"
                        title="Review Exception (Human Decision)"
                      >
                        <UserCheck className="h-3 w-3" />
                        <span className="hidden sm:inline">Review</span>
                      </Button>
                    )}
                    {inv.status === 'pending' && inv.ai_reconciliation_scheduled && isPastRecon && (
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={dispatchingId === inv.id}
                        onClick={() => onSendReminders(inv.id)}
                        className="h-7 px-2 text-[10px] font-semibold text-amber-600 dark:text-amber-400 hover:text-amber-700 hover:bg-amber-50 dark:hover:bg-amber-950/40 gap-1"
                        title="Dispatch automated reminder email to user & vendor now"
                      >
                        {dispatchingId === inv.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Send className="h-3 w-3" />
                        )}
                        <span className="hidden sm:inline">Notice</span>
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
  )
}
