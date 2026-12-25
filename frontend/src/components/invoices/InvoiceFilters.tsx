import { Search, Filter, Bell, Loader2 } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

interface InvoiceFiltersProps {
  statusFilter: string
  searchTerm: string
  scanningTerms: boolean
  totalCount: number
  filteredCount: number
  onStatusFilterChange: (status: string) => void
  onSearchChange: (search: string) => void
  onScanPaymentTerms: () => void
}

export function InvoiceFilters({
  statusFilter,
  searchTerm,
  scanningTerms,
  totalCount,
  filteredCount,
  onStatusFilterChange,
  onSearchChange,
  onScanPaymentTerms,
}: InvoiceFiltersProps) {
  return (
    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-card p-3 rounded-xl border border-border shadow-2xs">
      <div className="flex items-center gap-2 flex-1 max-w-md">
        <div className="relative flex-1">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Search by vendor, ID, notes..."
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-9 h-9 text-xs"
          />
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Filter className="h-3.5 w-3.5 text-muted-foreground" />
          <select
            value={statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-2.5 py-1 text-xs shadow-2xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="all">All Invoices</option>
            <option value="pending">Pending</option>
            <option value="paid">Paid</option>
            <option value="partial_payment">Partial Payment</option>
            <option value="exception_human_review">Exceptions</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 justify-between sm:justify-end">
        <Badge variant="outline" className="text-[11px] font-mono">
          Showing {filteredCount} of {totalCount}
        </Badge>

        <Button
          variant="outline"
          size="sm"
          onClick={onScanPaymentTerms}
          disabled={scanningTerms}
          className="text-xs h-9 gap-1.5 border-border"
        >
          {scanningTerms ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Scanning Terms...
            </>
          ) : (
            <>
              <Bell className="h-3.5 w-3.5 text-amber-500" />
              Scan Terms &amp; Reminders
            </>
          )}
        </Button>
      </div>
    </div>
  )
}
