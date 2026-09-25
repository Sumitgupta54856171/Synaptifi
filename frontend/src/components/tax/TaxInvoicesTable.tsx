import React from 'react'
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
  Filter,
  RefreshCw,
  Clock,
  CheckCircle2,
  Edit,
  Trash2,
  Loader2,
} from 'lucide-react'
import type { InvoiceTaxItem } from '../../types'

interface TaxInvoicesTableProps {
  invoices: InvoiceTaxItem[]
  loading: boolean
  hasFilteredItems: boolean
  onResetFilters: () => void
  onOpenApplyModal: (item: InvoiceTaxItem) => void
  onRemoveTax: (item: InvoiceTaxItem) => void
  sentinelRef: React.RefObject<HTMLDivElement | null>
  hasMore: boolean
  isLoadingMore: boolean
  visibleCount: number
  totalCount: number
  onLoadMore: () => void
  onLoadAll: () => void
}

export const TaxInvoicesTable: React.FC<TaxInvoicesTableProps> = ({
  invoices,
  loading,
  hasFilteredItems,
  onResetFilters,
  onOpenApplyModal,
  onRemoveTax,
  sentinelRef,
  hasMore,
  isLoadingMore,
  visibleCount,
  totalCount,
  onLoadMore,
  onLoadAll,
}) => {
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
    }).format(val || 0)
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-16 space-y-3">
        <RefreshCw className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Loading invoice tax details...</p>
      </div>
    )
  }

  if (!hasFilteredItems) {
    return (
      <div className="flex flex-col items-center justify-center p-16 text-center space-y-3">
        <div className="p-3 rounded-full bg-muted text-muted-foreground">
          <Filter className="h-6 w-6" />
        </div>
        <h3 className="font-semibold text-foreground">No invoices match the filter</h3>
        <p className="text-xs sm:text-sm text-muted-foreground max-w-sm">
          Try clearing your search query or selecting a different tax status filter.
        </p>
        <Button variant="outline" size="sm" onClick={onResetFilters}>
          Reset all filters
        </Button>
      </div>
    )
  }

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="w-[120px]">Invoice #</TableHead>
            <TableHead>Vendor</TableHead>
            <TableHead>Contract Type</TableHead>
            <TableHead>Due Date</TableHead>
            <TableHead className="text-right">Net Subtotal</TableHead>
            <TableHead className="text-center">Tax Rate</TableHead>
            <TableHead className="text-right">Tax Amount</TableHead>
            <TableHead className="text-right">Gross Total</TableHead>
            <TableHead className="text-right">Recon Target</TableHead>
            <TableHead className="text-center">Status</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {invoices.map((inv) => (
            <TableRow key={inv.invoice_id} className="hover:bg-muted/40 transition-colors">
              <TableCell className="font-mono font-medium text-xs sm:text-sm">
                {inv.invoice_number || `INV-${inv.invoice_id}`}
              </TableCell>

              <TableCell className="font-medium text-xs sm:text-sm max-w-[180px] truncate">
                {inv.vendor_name}
              </TableCell>

              <TableCell>
                {inv.ai_reconciliation_scheduled ? (
                  <Badge variant="outline" className="border-blue-500/30 text-blue-600 dark:text-blue-400 bg-blue-500/10 text-[11px] gap-1">
                    <Clock className="h-3 w-3" />
                    Net {inv.payment_terms_days ?? 30}
                  </Badge>
                ) : (
                  <Badge variant="outline" className="border-gray-500/20 text-muted-foreground text-[11px]">
                    General
                  </Badge>
                )}
              </TableCell>

              <TableCell className="text-xs text-muted-foreground">
                {inv.due_date ? inv.due_date.slice(0, 10) : '—'}
              </TableCell>

              <TableCell className="text-right font-medium text-xs sm:text-sm">
                {inv.tax_applied ? (
                  <span className="text-indigo-600 dark:text-indigo-400 font-semibold">
                    {formatCurrency(inv.subtotal)}
                  </span>
                ) : (
                  formatCurrency(inv.total)
                )}
              </TableCell>

              <TableCell className="text-center text-xs">
                {inv.tax_applied ? (
                  <Badge variant="secondary" className="font-mono text-[11px]">
                    {inv.tax_rate}% {inv.tax_type}
                  </Badge>
                ) : (
                  <span className="text-muted-foreground text-xs">—</span>
                )}
              </TableCell>

              <TableCell className="text-right font-medium text-xs sm:text-sm">
                {inv.tax_applied ? (
                  <span className="text-emerald-600 dark:text-emerald-400">
                    +{formatCurrency(inv.tax_amount)}
                  </span>
                ) : (
                  <span className="text-muted-foreground text-xs">$0.00</span>
                )}
              </TableCell>

              <TableCell className="text-right font-semibold text-xs sm:text-sm">
                {formatCurrency(inv.total)}
              </TableCell>

              <TableCell className="text-right font-mono text-xs sm:text-sm">
                <div className="flex items-center justify-end gap-1">
                  <span className={inv.tax_applied ? 'font-bold text-indigo-600 dark:text-indigo-400' : 'text-foreground'}>
                    {formatCurrency(inv.reconciliation_amount)}
                  </span>
                  {inv.tax_applied && (
                    <Badge variant="outline" className="text-[9px] py-0 px-1 border-indigo-500/40 text-indigo-600 dark:text-indigo-400 bg-indigo-500/10">
                      Subtotal
                    </Badge>
                  )}
                </div>
              </TableCell>

              <TableCell className="text-center">
                {inv.tax_applied ? (
                  <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-[11px] font-medium">
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                    {inv.tax_type} Applied
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="text-[11px] text-muted-foreground">
                    Standard
                  </Badge>
                )}
              </TableCell>

              <TableCell className="text-right">
                <div className="flex items-center justify-end gap-1.5">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 px-2 text-xs"
                    onClick={() => onOpenApplyModal(inv)}
                    title={inv.tax_applied ? 'Edit Tax Details' : 'Apply Tax to Invoice'}
                  >
                    <Edit className="h-3.5 w-3.5 mr-1" />
                    {inv.tax_applied ? 'Edit' : 'Apply'}
                  </Button>
                  {inv.tax_applied && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 px-2 text-xs text-rose-500 hover:text-rose-600 hover:bg-rose-500/10"
                      onClick={() => onRemoveTax(inv)}
                      title="Remove Tax"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {/* Lazy Loading Sentinel Bar */}
      <div
        ref={sentinelRef}
        className="p-3 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-muted-foreground bg-muted/20"
      >
        <div className="flex items-center gap-2">
          {isLoadingMore && <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />}
          <span>
            Showing {visibleCount} of {totalCount}{' '}
            {totalCount === 1 ? 'invoice' : 'invoices'}
          </span>
        </div>
        {hasMore ? (
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-muted-foreground hidden md:inline">
              Auto-loading on scroll
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={isLoadingMore}
              onClick={onLoadMore}
              className="h-7 text-xs px-2.5"
            >
              {isLoadingMore ? (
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
              onClick={onLoadAll}
              className="h-7 text-xs px-2.5 text-primary hover:text-primary hover:bg-primary/10"
            >
              Show All ({totalCount})
            </Button>
          </div>
        ) : totalCount > 0 ? (
          <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
            <CheckCircle2 className="h-3.5 w-3.5" />
            All invoices loaded
          </span>
        ) : null}
      </div>
    </div>
  )
}
