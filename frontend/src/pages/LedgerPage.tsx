import { useEffect, useState, useCallback } from 'react'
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
import { Input } from '@/components/ui/input'
import { toast } from '@/components/ui/sonner'
import {
  Landmark,
  PlusCircle,
  CheckCircle2,
  Clock,
  Search,
  Loader2,
  DollarSign,
} from 'lucide-react'
import { fetchLedger, fetchLedgerSummary, createLedgerEntry } from '../services/api'
import type { BankLedger, LedgerSummary } from '../types'
import { useLazyLoad } from '../hooks/useLazyLoad'
import { BankStatementUpload } from '../components/BankStatementUpload'

export function LedgerPage() {
  const [ledgerEntries, setLedgerEntries] = useState<BankLedger[]>([])
  const [summary, setSummary] = useState<LedgerSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [filterMatched, setFilterMatched] = useState<'all' | 'unmatched' | 'matched'>('all')
  const [searchTerm, setSearchTerm] = useState('')

  // Form states
  const [transactionDate, setTransactionDate] = useState(
    new Date().toISOString().split('T')[0]
  )
  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [formSuccess, setFormSuccess] = useState<string | null>(null)

  const loadLedger = useCallback(async () => {
    setLoading(true)
    try {
      const isMatchedParam =
        filterMatched === 'all'
          ? undefined
          : filterMatched === 'matched'
          ? true
          : false

      const [data, summaryData] = await Promise.all([
        fetchLedger(isMatchedParam, 5000),
        fetchLedgerSummary().catch((e) => {
          console.warn('Failed to load ledger summary:', e)
          return null
        }),
      ])
      setLedgerEntries(data)
      if (summaryData) {
        setSummary(summaryData)
      }
    } catch (err: unknown) {
      console.error('Failed to load bank ledger:', err)
      const msg = err instanceof Error ? err.message : 'Could not fetch bank ledger'
      toast.error('Ledger Sync Error', {
        description: msg,
      })
    } finally {
      setLoading(false)
    }
  }, [filterMatched])

  useEffect(() => {
    loadLedger()
  }, [loadLedger])

  const handleCreateLedgerEntry = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    setFormSuccess(null)

    if (!transactionDate) {
      const err = 'Please choose a transaction date.'
      setFormError(err)
      toast.error(err)
      return
    }
    const numAmount = parseFloat(amount)
    if (isNaN(numAmount) || numAmount <= 0) {
      const err = 'Please enter a valid deposit amount greater than $0.00.'
      setFormError(err)
      toast.error(err)
      return
    }
    if (!description.trim()) {
      const err = 'Please enter a description or wire memo.'
      setFormError(err)
      toast.error(err)
      return
    }

    setSubmitting(true)
    try {
      const newEntry = await createLedgerEntry({
        transaction_date: transactionDate,
        received_amount: Math.round(numAmount * 100) / 100,
        description: description.trim(),
      })

      const successMsg = `Recorded Bank Transaction #${newEntry.id} for $${newEntry.received_amount.toFixed(2)}!`
      setFormSuccess(successMsg)
      toast.success('Deposit Recorded', {
        description: successMsg,
      })
      setAmount('')
      setDescription('')
      await loadLedger()
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Failed to record bank transaction.'
      setFormError(errMsg)
      toast.error('Record Failed', {
        description: errMsg,
      })
    } finally {
      setSubmitting(false)
    }
  }

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(val)
  }

  const formatDate = (dateStr: string) => {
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

  const filteredEntries = ledgerEntries.filter((entry) => {
    if (!searchTerm.trim()) return true
    const term = searchTerm.toLowerCase()
    return (
      entry.description.toLowerCase().includes(term) ||
      (entry.reference_id && entry.reference_id.toLowerCase().includes(term)) ||
      String(entry.id).includes(term) ||
      String(entry.received_amount).includes(term)
    )
  })

  // Scroll-based progressive lazy loading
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

  // Fallback calculations if summary is not yet loaded
  const fallbackTotalDeposits = ledgerEntries.reduce((sum, e) => sum + (e.received_amount || 0), 0)
  const fallbackMatchedCount = ledgerEntries.filter((e) => e.is_matched).length
  const fallbackUnmatchedCount = ledgerEntries.length - fallbackMatchedCount

  const displayTotalDeposits = summary ? summary.total_deposits : fallbackTotalDeposits
  const displayTotalTransactions = summary ? summary.total_transactions : ledgerEntries.length
  const displayUnmatchedCount = summary ? summary.unmatched_count : fallbackUnmatchedCount
  const displayMatchedCount = summary ? summary.matched_count : fallbackMatchedCount
  const displayUnmatchedAmount = summary ? summary.unmatched_amount : 0
  const displayMatchedAmount = summary ? summary.matched_amount : 0

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Bank Ledger</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Record bank deposits and view all incoming transaction records for AI invoice matching.
        </p>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="shadow-xs border-border/80">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Total Deposits
            </CardTitle>
            <div className="p-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600">
              <DollarSign className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight">
              {loading && !summary ? '—' : formatCurrency(displayTotalDeposits)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {displayTotalTransactions} total bank transactions
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-xs border-border/80">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Available (Unmatched)
            </CardTitle>
            <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-600">
              <Clock className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-amber-600 dark:text-amber-400">
              {loading && !summary ? '—' : displayUnmatchedCount}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {formatCurrency(displayUnmatchedAmount)} unallocated deposits
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-xs border-border/80">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Reconciled (Matched)
            </CardTitle>
            <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">
              {loading && !summary ? '—' : displayMatchedCount}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {formatCurrency(displayMatchedAmount)} matched to invoices
            </p>
          </CardContent>
        </Card>
      </div>

      {/* AI Bank Statement & Transaction Extraction Section */}
      <BankStatementUpload onUploadSuccess={loadLedger} />

      {/* Form Card: Add Bank Transaction */}
      <Card className="shadow-sm border-border">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-md bg-primary/10 text-primary">
              <PlusCircle className="h-4 w-4" />
            </div>
            <CardTitle className="text-base font-bold">Record Bank Transaction</CardTitle>
          </div>
          <CardDescription className="text-xs">
            Add wire transfers, ACH deposits, or checks. The AI reconciliation agent compares these records against pending invoices.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateLedgerEntry} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">
                  Transaction Date <span className="text-rose-500">*</span>
                </label>
                <Input
                  type="date"
                  value={transactionDate}
                  onChange={(e) => setTransactionDate(e.target.value)}
                  disabled={submitting}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">
                  Received Amount (USD) <span className="text-rose-500">*</span>
                </label>
                <Input
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  disabled={submitting}
                  required
                />
              </div>

              <div className="space-y-1.5 sm:col-span-1">
                <label className="text-xs font-semibold text-foreground">
                  Description / Wire Memo <span className="text-rose-500">*</span>
                </label>
                <Input
                  type="text"
                  placeholder="e.g. ACH DEP: Snowflake Inc INV-001"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  disabled={submitting}
                  required
                />
              </div>
            </div>

            {formError && (
              <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">{formError}</p>
            )}
            {formSuccess && (
              <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                {formSuccess}
              </p>
            )}

            <div className="flex justify-end">
              <Button type="submit" disabled={submitting} className="h-9 px-4 gap-2 text-xs font-semibold">
                {submitting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Recording...
                  </>
                ) : (
                  <>
                    <PlusCircle className="h-3.5 w-3.5" />
                    Add Transaction
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Ledger Table */}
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
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8 h-8 text-xs"
              />
            </div>

            <div className="flex items-center gap-1 bg-muted/60 p-0.5 rounded-lg border border-border">
              {(['all', 'unmatched', 'matched'] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setFilterMatched(tab)}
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
                      <TableCell className="font-mono text-xs font-semibold truncate" title={entry.reference_id || ('TXN-' + String(entry.id).padStart(4, '0'))}>
                        {entry.reference_id || ('TXN-' + String(entry.id).padStart(4, '0'))}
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
                          <Badge variant="outline" className="text-amber-600 dark:text-amber-400 border-amber-500/30 gap-1 font-medium bg-amber-500/10">
                            <Clock className="h-3 w-3" /> Available
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-xs font-mono">
                        {entry.matched_invoice_id ? (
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
    </div>
  )
}
