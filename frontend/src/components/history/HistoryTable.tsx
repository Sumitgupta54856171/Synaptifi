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
  History,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Bot,
  UserCheck,
  TrendingUp,
  Loader2,
} from 'lucide-react'
import type { Invoice } from '../../types'
import { useLazyLoad } from '../../hooks/useLazyLoad'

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

interface HistoryTableProps {
  invoices: Invoice[]
  loading: boolean
  filterType: 'all' | 'paid' | 'rejected'
  searchTerm: string
  startDate: string
  endDate: string
  onViewDetail: (inv: Invoice) => void
}

export function HistoryTable({
  invoices,
  loading,
  filterType,
  searchTerm,
  startDate,
  endDate,
  onViewDetail,
}: HistoryTableProps) {
  const {
    visibleItems: visibleInvoices,
    hasMore: hasMoreInvoices,
    isLoadingMore: loadingMoreInvoices,
    sentinelRef: historySentinelRef,
    visibleCount: visibleInvoicesCount,
    totalCount: totalInvoicesCount,
    loadMore: loadMoreInvoices,
    loadAll: loadAllInvoices,
  } = useLazyLoad(invoices, {
    batchSize: 15,
    stepSize: 10,
    resetKey: `${filterType}-${searchTerm}-${startDate}-${endDate}`,
  })

  if (loading) {
    return (
      <div className="py-12 flex flex-col items-center justify-center text-muted-foreground">
        <Loader2 className="h-7 w-7 animate-spin mb-2 text-primary" />
        <p className="text-sm font-medium">Loading history logs...</p>
      </div>
    )
  }

  if (invoices.length === 0) {
    return (
      <div className="py-14 px-4 text-center">
        <History className="h-9 w-9 text-muted-foreground/50 mx-auto mb-2" />
        <p className="text-sm font-medium text-foreground">No resolved invoices found</p>
        <p className="text-xs text-muted-foreground mt-0.5">
          Invoices will appear here once they are marked as 'paid' via AI matching or approved/rejected via the Exception Queue.
        </p>
      </div>
    )
  }

  return (
    <div className="overflow-x-auto">
      <Table className="w-full table-fixed min-w-[900px]">
        <TableHeader>
          <TableRow className="bg-muted/40 hover:bg-muted/40">
            <TableHead className="w-[11%]">ID</TableHead>
            <TableHead className="w-[18%]">Vendor</TableHead>
            <TableHead className="w-[11%]">Amount</TableHead>
            <TableHead className="w-[11%]">Due Date</TableHead>
            <TableHead className="w-[11%]">Outcome</TableHead>
            <TableHead className="w-[12%]">Bank Record</TableHead>
            <TableHead className="w-[26%]">AI Reasoning &amp; Audit Notes</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {visibleInvoices.map((inv) => {
            const isHumanAction =
              inv.resolution_notes?.toLowerCase().includes('human review') ||
              inv.resolution_notes?.toLowerCase().includes('cfo')
            const isAIAction =
              inv.resolution_notes?.toLowerCase().includes('ai agent') ||
              inv.resolution_notes?.toLowerCase().includes('auto-reconciled')
            const noteText = inv.resolution_notes || inv.reasoning || 'No audit notes recorded'

            return (
              <TableRow key={inv.id} className="hover:bg-muted/30">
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
                <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                  {formatDate(inv.due_date)}
                </TableCell>
                <TableCell>
                  {inv.status === 'paid' ? (
                    <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 gap-1 font-medium">
                      <CheckCircle2 className="h-3 w-3" /> Paid
                    </Badge>
                  ) : (
                    <Badge
                      variant="outline"
                      className="text-rose-600 dark:text-rose-400 border-rose-500/30 gap-1 font-medium bg-rose-500/10"
                    >
                      <XCircle className="h-3 w-3" /> Rejected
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
                <TableCell className="overflow-hidden">
                  <div className="flex flex-col gap-1 max-w-full">
                    <div className="flex items-center gap-1.5 truncate">
                      {isHumanAction ? (
                        <UserCheck className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
                      ) : isAIAction ? (
                        <Bot className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                      ) : (
                        <TrendingUp className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                      )}
                      <span
                        className="text-[11px] text-muted-foreground truncate leading-tight font-medium"
                        title={noteText}
                      >
                        {noteText}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onViewDetail(inv)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 hover:underline transition-colors self-start"
                    >
                      <ExternalLink className="h-2.5 w-2.5" />
                      <span>View Full Detail</span>
                    </button>
                  </div>
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>

      {/* Lazy Loading Sentinel Bar */}
      <div
        ref={historySentinelRef}
        className="p-3 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-muted-foreground bg-muted/20"
      >
        <div className="flex items-center gap-2">
          {loadingMoreInvoices && <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />}
          <span>
            Showing {visibleInvoicesCount} of {totalInvoicesCount}{' '}
            {totalInvoicesCount === 1 ? 'record' : 'records'}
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
            All history records loaded
          </span>
        ) : null}
      </div>
    </div>
  )
}
