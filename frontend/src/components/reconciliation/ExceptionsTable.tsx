import { Link } from 'react-router-dom'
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
import {
  CheckCircle2,
  Loader2,
  Mail,
  Layers,
  ChevronDown,
  ExternalLink,
  Check,
  Percent,
  XCircle,
} from 'lucide-react'
import type { Invoice } from '../../types'

interface ExceptionsTableProps {
  exceptions: Invoice[]
  visibleExceptions: Invoice[]
  hasMoreExceptions: boolean
  loadingExceptions: boolean
  processingId: number | null
  generatingInvoiceId: number | null
  acceptingPartialId: number | null
  onLoadMore: () => void
  onOpenEmailDialog: (invoice: Invoice) => void
  onAcceptPartialMatch: (invoice: Invoice) => void
  onInitiateResolution: (invoice: Invoice, action: 'paid' | 'rejected') => void
  onViewDetail: (invoice: Invoice) => void
}

export function ExceptionsTable({
  exceptions,
  visibleExceptions,
  hasMoreExceptions,
  loadingExceptions,
  processingId,
  generatingInvoiceId,
  acceptingPartialId,
  onLoadMore,
  onOpenEmailDialog,
  onAcceptPartialMatch,
  onInitiateResolution,
  onViewDetail,
}: ExceptionsTableProps) {
  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val)

  return (
    <Card className="shadow-sm border-border">
      <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-4 gap-2">
        <div>
          <div className="flex items-center gap-2">
            <CardTitle className="text-lg font-bold">Exceptions Review Queue</CardTitle>
            <Badge
              variant={exceptions.length > 0 ? 'destructive' : 'secondary'}
              className="px-2 py-0.5"
            >
              {exceptions.length} {exceptions.length !== 1 ? 'Exceptions' : 'Exception'}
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
              className="gap-1.5 text-xs border-indigo-200 dark:border-indigo-900 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 font-medium cursor-pointer"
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
                      <TableCell
                        className="w-[105px] font-mono text-xs font-semibold truncate"
                        title={inv.invoice_number || `INV-${String(inv.id).padStart(4, '0')}`}
                      >
                        {inv.invoice_number || `INV-${String(inv.id).padStart(4, '0')}`}
                      </TableCell>
                      <TableCell className="w-[185px] truncate">
                        <div className="flex flex-col truncate">
                          <span
                            className="font-medium text-sm text-foreground truncate"
                            title={inv.vendor_name}
                          >
                            {inv.vendor_name}
                          </span>
                          <span
                            className="text-[11px] text-muted-foreground font-mono truncate"
                            title={inv.vendor_email || 'No email attached'}
                          >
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
                            onClick={() => onViewDetail(inv)}
                            className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 hover:underline transition-colors px-1 py-0.5 rounded bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200/50 dark:border-indigo-800/40 shrink-0 cursor-pointer"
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
                            onClick={() => onOpenEmailDialog(inv)}
                            disabled={isProcessing}
                            className="text-[11px] h-7 px-2 border-amber-300 dark:border-amber-700/60 text-amber-800 dark:text-amber-300 bg-amber-50/50 dark:bg-amber-950/30 hover:bg-amber-100 hover:text-amber-900 dark:hover:bg-amber-900/50 shrink-0 cursor-pointer"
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
                            onClick={() => onAcceptPartialMatch(inv)}
                            disabled={isProcessing || acceptingPartialId === inv.id}
                            className="text-[11px] h-7 px-2 border-indigo-300 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 bg-indigo-50/40 dark:bg-indigo-950/20 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 font-medium shrink-0 cursor-pointer"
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
                            onClick={() => onInitiateResolution(inv, 'paid')}
                            disabled={isProcessing || acceptingPartialId === inv.id}
                            className="text-[11px] h-7 px-2 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 bg-emerald-50/40 dark:bg-emerald-950/20 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 font-medium shrink-0 cursor-pointer"
                            title="Approve invoice and mark as reconciled"
                          >
                            <Check className="h-3 w-3 mr-1" />
                            <span>Approve</span>
                          </Button>

                          {/* Direct Reject */}
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() => onInitiateResolution(inv, 'rejected')}
                            disabled={isProcessing || acceptingPartialId === inv.id}
                            className="text-[11px] h-7 px-2 border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 bg-rose-50/40 dark:bg-rose-950/20 hover:bg-rose-100 dark:hover:bg-rose-900/40 font-medium shrink-0 cursor-pointer"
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
              onClick={onLoadMore}
              className="text-xs gap-1.5 cursor-pointer"
            >
              <span>Load More Exceptions ({exceptions.length - visibleExceptions.length} remaining)</span>
              <ChevronDown className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
