import {
  Card,
} from '@/components/ui/card'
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
import { Send, CheckCircle, Loader2 } from 'lucide-react'
import type { ActivePartialInvoice } from '../../types'

function formatCurrency(val: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val)
}

function formatDate(dateStr: string) {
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

interface ActivePartialInvoicesTableProps {
  invoices: ActivePartialInvoice[]
  highlightId?: number
  approvingInvoiceId?: number | null
  onSendNotice: (inv: { id: number; number: string; vendor: string; remaining: number }) => void
  onApproveComplete?: (invoiceId: number) => void
}

export function ActivePartialInvoicesTable({
  invoices,
  highlightId,
  approvingInvoiceId,
  onSendNotice,
  onApproveComplete,
}: ActivePartialInvoicesTableProps) {
  return (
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
          {invoices.length} Active
        </Badge>
      </div>

      {invoices.length === 0 ? (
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
              {invoices.map((inv) => {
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
                      <div className="flex items-center justify-end gap-1.5">
                        {onApproveComplete && (
                          <Button
                            variant="default"
                            size="sm"
                            disabled={approvingInvoiceId === inv.invoice_id}
                            onClick={() => onApproveComplete(inv.invoice_id)}
                            className="h-7 px-2.5 text-xs gap-1 bg-emerald-600 hover:bg-emerald-700 text-white font-medium shadow-xs"
                            title="Manually approve this partial payment as complete settlement (status: paid)"
                          >
                            {approvingInvoiceId === inv.invoice_id ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <CheckCircle className="h-3 w-3" />
                            )}
                            {inv.remaining_balance <= 0.01 ? 'Settle Full' : 'Approve Complete'}
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            onSendNotice({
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
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  )
}
