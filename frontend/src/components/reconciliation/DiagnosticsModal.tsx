import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { AlertCircle, Percent, Check, XCircle } from 'lucide-react'
import type { Invoice } from '../../types'

interface DiagnosticsModalProps {
  viewingDetailInvoice: Invoice | null
  acceptingPartialId: number | null
  onClose: () => void
  onAcceptPartialMatch: (invoice: Invoice) => void
  onApprove: (invoice: Invoice) => void
  onReject: (invoice: Invoice) => void
}

export function DiagnosticsModal({
  viewingDetailInvoice,
  acceptingPartialId,
  onClose,
  onAcceptPartialMatch,
  onApprove,
  onReject,
}: DiagnosticsModalProps) {
  if (!viewingDetailInvoice) return null

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val)

  return (
    <Dialog open={true} onOpenChange={onClose}>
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
              <p className="font-semibold text-foreground">
                {formatCurrency(viewingDetailInvoice.amount)}
              </p>
            </div>
            <div>
              <span className="text-muted-foreground">Due Date:</span>
              <p className="font-mono text-foreground">{viewingDetailInvoice.due_date}</p>
            </div>
            <div>
              <span className="text-muted-foreground">Status:</span>
              <p className="font-semibold text-amber-600 capitalize">
                {viewingDetailInvoice.status.replace(/_/g, ' ')}
              </p>
            </div>
          </div>

          <div className="space-y-1">
            <span className="font-semibold text-foreground">AI Root-Cause Explanation:</span>
            <p className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-lg text-amber-800 dark:text-amber-200 leading-relaxed">
              {viewingDetailInvoice.reasoning ||
                viewingDetailInvoice.resolution_notes ||
                'Pending matching bank credit or multi-transaction payment.'}
            </p>
          </div>

          {viewingDetailInvoice.matched_ledger_id && (
            <div className="p-2.5 rounded-lg bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 flex items-center justify-between">
              <span>Linked Bank Ledger Reference:</span>
              <span className="font-mono font-bold">
                #LEDGER-{viewingDetailInvoice.matched_ledger_id}
              </span>
            </div>
          )}
        </div>

        <DialogFooter className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-3 border-t border-border">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => onAcceptPartialMatch(viewingDetailInvoice)}
              disabled={acceptingPartialId === viewingDetailInvoice.id}
              className="text-xs h-8 gap-1.5 border-indigo-300 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 bg-indigo-50/50 dark:bg-indigo-950/30 hover:bg-indigo-100 font-semibold cursor-pointer"
            >
              <Percent className="h-3.5 w-3.5" />
              <span>Accept Partial Match</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => onApprove(viewingDetailInvoice)}
              className="text-xs h-8 gap-1.5 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 bg-emerald-50/50 dark:bg-emerald-950/30 hover:bg-emerald-100 font-semibold cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Approve (Mark Paid)</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => onReject(viewingDetailInvoice)}
              className="text-xs h-8 gap-1.5 border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 bg-rose-50/50 dark:bg-rose-950/30 hover:bg-rose-100 font-semibold cursor-pointer"
            >
              <XCircle className="h-3.5 w-3.5" />
              <span>Reject</span>
            </Button>
          </div>
          <Button
            variant="outline"
            onClick={onClose}
            className="text-xs h-8 cursor-pointer"
          >
            Close Diagnostics
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
