import {
  FileText,
  Clock,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Percent,
  Mail,
  Send,
  Loader2,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { Invoice } from '../../types'
import { getInvoiceStatusBadge } from './InvoiceTable'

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

interface InvoiceDetailModalProps {
  invoice: Invoice | null
  resolvingId: number | null
  acceptingPartialId: number | null
  dispatchingId: number | null
  onClose: () => void
  onResolveException: (id: number, action: 'paid' | 'rejected') => void
  onAcceptPartialMatch: (id: number) => void
  onSendInvoiceReminders: (id: number) => void
}

export function InvoiceDetailModal({
  invoice,
  resolvingId,
  acceptingPartialId,
  dispatchingId,
  onClose,
  onResolveException,
  onAcceptPartialMatch,
  onSendInvoiceReminders,
}: InvoiceDetailModalProps) {
  if (!invoice) return null

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400">
              <FileText className="h-4 w-4" />
            </span>
            <DialogTitle className="text-base font-bold">
              Invoice &amp; Reconciliation Details
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-muted-foreground">
            Audit trail, resolution notes, and vendor billing status for Invoice #{invoice.invoice_number || invoice.id}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2 text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 bg-muted/40 rounded-xl border border-border/80">
            <div>
              <span className="text-muted-foreground">Invoice #:</span>
              <p className="font-mono font-semibold text-foreground">
                {invoice.invoice_number || 'INV-' + String(invoice.id).padStart(4, '0')}
              </p>
            </div>
            <div>
              <span className="text-muted-foreground">Vendor:</span>
              <p className="font-semibold text-foreground truncate">{invoice.vendor_name}</p>
            </div>
            <div>
              <span className="text-muted-foreground">Amount:</span>
              <p className="font-semibold text-foreground">{formatCurrency(invoice.amount)}</p>
            </div>
            <div>
              <span className="text-muted-foreground">Status:</span>
              <div className="mt-0.5">{getInvoiceStatusBadge(invoice.status)}</div>
            </div>
          </div>

          {/* Conditional Block based on Invoice Status and Scheduler */}
          {invoice.status === 'exception_human_review' ? (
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
                  disabled={resolvingId === invoice.id || acceptingPartialId === invoice.id}
                  onClick={() => onAcceptPartialMatch(invoice.id)}
                  className="h-8 text-xs gap-1.5 border-indigo-300 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 bg-indigo-50/50 dark:bg-indigo-950/30 hover:bg-indigo-100 font-semibold shadow-xs"
                >
                  {acceptingPartialId === invoice.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Percent className="h-3.5 w-3.5" />
                  )}
                  Accept Partial Match
                </Button>
                <Button
                  size="sm"
                  disabled={resolvingId === invoice.id || acceptingPartialId === invoice.id}
                  onClick={() => onResolveException(invoice.id, 'paid')}
                  className="h-8 text-xs gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-xs"
                >
                  {resolvingId === invoice.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  Approve Invoice (Mark Paid)
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={resolvingId === invoice.id}
                  onClick={() => onResolveException(invoice.id, 'rejected')}
                  className="h-8 text-xs gap-1.5 border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-semibold shadow-xs"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Reject Invoice
                </Button>
              </div>
            </div>
          ) : invoice.ai_reconciliation_scheduled ? (
            /* Payment Terms & Automated Reconciliation Pipeline */
            <div className="p-3.5 rounded-xl border border-border/80 bg-muted/30 space-y-2.5">
              <div className="flex items-center justify-between border-b border-border/60 pb-2">
                <span className="font-bold text-foreground flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-amber-500" />
                  Payment Terms &amp; Reconciliation Schedule
                </span>
                <Badge variant="outline" className="text-[10px] font-mono font-semibold">
                  Net {invoice.payment_terms_days || 30} Days
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                <div className="p-2 bg-background rounded-lg border border-border">
                  <span className="text-muted-foreground block text-[10px]">Invoice Issue Date</span>
                  <strong className="text-foreground font-mono">
                    {formatDate(invoice.invoice_date || invoice.created_at?.split('T')[0] || '')}
                  </strong>
                </div>
                <div className="p-2 bg-background rounded-lg border border-border">
                  <span className="text-muted-foreground block text-[10px]">Payment Due Date</span>
                  <strong className="text-foreground font-mono">
                    {formatDate(invoice.due_date)}
                  </strong>
                </div>
                <div className="p-2 bg-background rounded-lg border border-border">
                  <span className="text-muted-foreground block text-[10px]">Reconciliation Date (+1d)</span>
                  <strong className="text-amber-600 dark:text-amber-400 font-mono">
                    {formatDate(invoice.reconciliation_date || addDays(invoice.due_date, 1))}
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
                      {invoice.reminder_sent_at ? (
                        <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> Sent ({formatDate(invoice.reminder_sent_at)})
                        </span>
                      ) : (
                        <span className="text-muted-foreground">Pending overdue check</span>
                      )}
                    </span>
                  </div>
                  <div className="p-2 bg-background rounded-lg border border-border flex items-center justify-between">
                    <span className="text-muted-foreground">Vendor Overdue Notice:</span>
                    <span className="font-medium text-foreground">
                      {invoice.vendor_reminder_sent_at ? (
                        <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> Dispatched ({formatDate(invoice.vendor_reminder_sent_at)})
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
                Due: {formatDate(invoice.due_date)}
              </Badge>
            </div>
          )}

          {invoice.matched_ledger_id && (
            <div className="p-2.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 flex items-center justify-between">
              <span className="font-medium">Matched Bank Ledger Record:</span>
              <span className="font-mono font-bold">#TXN-{String(invoice.matched_ledger_id).padStart(4, '0')}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <span className="font-semibold text-foreground">AI Reasoning &amp; Resolution Notes:</span>
            <div className="p-3 bg-muted/60 border border-border/80 rounded-xl text-foreground font-sans text-xs leading-relaxed whitespace-pre-wrap">
              {invoice.resolution_notes || invoice.reasoning || 'No specific audit remarks recorded.'}
            </div>
          </div>
        </div>

        <DialogFooter className="flex flex-row items-center justify-between gap-2">
          <div>
            {invoice.status === 'pending' &&
              invoice.ai_reconciliation_scheduled &&
              invoice.reconciliation_date &&
              getTodayString() >= invoice.reconciliation_date && (
                <Button
                  size="sm"
                  disabled={dispatchingId === invoice.id}
                  onClick={() => onSendInvoiceReminders(invoice.id)}
                  className="h-8 text-xs gap-1.5 bg-amber-600 hover:bg-amber-700 text-white font-semibold"
                >
                  {dispatchingId === invoice.id ? (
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
            onClick={onClose}
            className="text-xs h-8"
          >
            Close View
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
