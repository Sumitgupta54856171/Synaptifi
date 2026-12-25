import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/table'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Landmark,
  CheckCircle2,
  Clock,
  Search,
  Loader2,
} from 'lucide-react'
import type { BankLedger } from '../../types'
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

interface LedgerTableProps {
  entries: BankLedger[]
  loading: boolean
  searchTerm: string
  filterMatched: 'all' | 'unmatched' | 'matched'
  displayTotalTransactions: number
  displayUnmatchedCount: number
  displayMatchedCount: number
  onSearchChange: (search: string) => void
  onFilterChange: (filter: 'all' | 'unmatched' | 'matched') => void
}

export function LedgerTable({
  entries,
  loading,
  searchTerm,
  filterMatched,
  displayTotalTransactions,
  displayUnmatchedCount,
  displayMatchedCount,
  onSearchChange,
  onFilterChange,
}: LedgerTableProps) {
  const filteredEntries = entries.filter((entry) => {
    if (!searchTerm.trim()) return true
    const term = searchTerm.toLowerCase()
    return (
      entry.description.toLowerCase().includes(term) ||
      (entry.reference_id && entry.reference_id.toLowerCase().includes(term)) ||
      String(entry.id).includes(term) ||
      String(entry.received_amount).includes(term)
    )
  })

  const {
    visibleItems: visibleEntries,
    hasMore: hasMoreEntries,
    isLoadingMore: loadingMoreEntries,
    sentinelRef: ledgerSentinelRef,
    visibleCount: visibleEntriesCount,
    totalCount: totalEntriesCount,
    loadMore: loadMoreEntries,
    loadAll: loadAllEntries,
  } = useLazyLoad(filteredEntries, {
    batchSize: 15,
    stepSize: 10,
    resetKey: `${filterMatched}-${searchTerm}`,
  })

  return (
    <Card className="shadow-sm border-border">
      <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-4 gap-3">
        <div>
          <div className="flex items-center gap-2">
            <CardTitle className="text-base font-bold">Bank Records</CardTitle>
            <Badge variant="secondary" className="px-2 py-0.5 text-xs">
              {filteredEntries.length} Records
            </Badge>
          </div>
          <CardDescription className="text-xs mt-0.5">
            Verified bank transaction records matched against accounts payable.
          </CardDescription>
        </div>

        {/* Search and Filters */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-48">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Search memo..."
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              className="pl-8 h-8 text-xs"
            />
          </div>

          <div className="flex items-center gap-1 bg-muted/60 p-0.5 rounded-lg border border-border">
            {(['all', 'unmatched', 'matched'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => onFilterChange(tab)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition ${
                  filterMatched === tab
                    ? 'bg-background text-foreground shadow-xs font-semibold'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {tab === 'all'
                  ? `All (${displayTotalTransactions})`
                  : tab === 'unmatched'
                  ? `Available (${displayUnmatchedCount})`
                  : `Matched (${displayMatchedCount})`}
              </button>
            ))}
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center text-muted-foreground">
            <Loader2 className="h-7 w-7 animate-spin mb-2 text-primary" />
            <p className="text-sm font-medium">Loading ledger transactions...</p>
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="py-14 px-4 text-center">
            <Landmark className="h-9 w-9 text-muted-foreground/50 mx-auto mb-2" />
            <p className="text-sm font-medium text-foreground">No bank transactions found</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {searchTerm || filterMatched !== 'all'
                ? 'Try clearing your filter or search query.'
                : 'Add a new bank transaction above.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table className="w-full table-fixed min-w-[800px]">
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="w-[12%]">ID</TableHead>
                  <TableHead className="w-[14%]">Date</TableHead>
                  <TableHead className="w-[14%]">Received Amount</TableHead>
                  <TableHead className="w-[32%]">Description / Memo</TableHead>
                  <TableHead className="w-[14%]">Matching Status</TableHead>
                  <TableHead className="w-[14%]">Matched Invoice</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleEntries.map((entry) => (
                  <TableRow key={entry.id} className="hover:bg-muted/30">
                    <TableCell
                      className="font-mono text-xs font-semibold truncate"
                      title={entry.reference_id || 'TXN-' + String(entry.id).padStart(4, '0')}
                    >
                      {entry.reference_id || 'TXN-' + String(entry.id).padStart(4, '0')}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {formatDate(entry.transaction_date)}
                    </TableCell>
                    <TableCell className="font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                      {formatCurrency(entry.received_amount)}
                    </TableCell>
                    <TableCell className="text-xs font-medium text-foreground truncate" title={entry.description}>
                      {entry.description}
                    </TableCell>
                    <TableCell>
                      {entry.is_matched ? (
                        <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 gap-1 font-medium">
                          <CheckCircle2 className="h-3 w-3" /> Matched
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="text-amber-600 dark:text-amber-400 border-amber-500/30 gap-1 font-medium bg-amber-500/10"
                        >
                          <Clock className="h-3 w-3" /> Available
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-xs font-mono">
                      {entry.allocations?.length ? (
                        <div className="space-y-1">
                          {entry.allocations.map(part => (
                            <div key={part.invoice_id}>INV-{String(part.invoice_id).padStart(4, '0')} · ${part.amount.toFixed(2)}</div>
                          ))}
                        </div>
                      ) : entry.matched_invoice_id ? (
                        <span className="font-medium text-primary">
                          INV-{String(entry.matched_invoice_id).padStart(4, '0')}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            {/* Lazy Loading Sentinel Bar */}
            <div
              ref={ledgerSentinelRef}
              className="p-3 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-muted-foreground bg-muted/20"
            >
              <div className="flex items-center gap-2">
                {loadingMoreEntries && <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />}
                <span>
                  Showing {visibleEntriesCount} of {totalEntriesCount}{' '}
                  {totalEntriesCount === 1 ? 'transaction' : 'transactions'}
                </span>
              </div>
              {hasMoreEntries ? (
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-muted-foreground hidden md:inline">
                    Auto-loading on scroll
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={loadingMoreEntries}
                    onClick={loadMoreEntries}
                    className="h-7 text-xs px-2.5"
                  >
                    {loadingMoreEntries ? (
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
                    onClick={loadAllEntries}
                    className="h-7 text-xs px-2.5 text-primary hover:text-primary hover:bg-primary/10"
                  >
                    Show All ({totalEntriesCount})
                  </Button>
                </div>
              ) : totalEntriesCount > 0 ? (
                <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  All bank transactions loaded
                </span>
              ) : null}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
