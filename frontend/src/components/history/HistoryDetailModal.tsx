import { Bot } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import type { Invoice } from '../../types'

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

interface HistoryDetailModalProps {
  invoice: Invoice | null
  onClose: () => void
}

export function HistoryDetailModal({ invoice, onClose }: HistoryDetailModalProps) {
  if (!invoice) return null

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400">
              <Bot className="h-4 w-4" />
            </span>
            <DialogTitle className="text-base font-bold">
              Audit Trail &amp; AI Reasoning Breakdown
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-muted-foreground">
            Detailed reconciliation diagnostics, linked transaction records, and auditor remarks for Invoice #{invoice.invoice_number || invoice.id}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2 text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 bg-muted/40 rounded-xl border border-border/80">
            <div>
              <span className="text-muted-foreground">Invoice #:</span>
              <p className="font-mono font-semibold text-foreground">
                {invoice.invoice_number || ('INV-' + String(invoice.id).padStart(4, '0'))}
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
              <span className="text-muted-foreground">Due Date:</span>
              <p className="font-mono text-foreground">{formatDate(invoice.due_date)}</p>
            </div>
          </div>

          {invoice.matched_ledger_id && (
            <div className="p-2.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 flex items-center justify-between">
              <span className="font-medium">Linked Bank Transaction:</span>
              <span className="font-mono font-bold">#TXN-{String(invoice.matched_ledger_id).padStart(4, '0')}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <span className="font-semibold text-foreground">Complete AI Reasoning &amp; Audit Notes:</span>
            <div className="p-3 bg-muted/60 border border-border/80 rounded-xl text-foreground font-sans text-xs leading-relaxed whitespace-pre-wrap">
              {invoice.resolution_notes || invoice.reasoning || 'No specific audit notes recorded.'}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            size="sm"
            onClick={onClose}
            className="text-xs h-8"
          >
            Close Audit View
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
