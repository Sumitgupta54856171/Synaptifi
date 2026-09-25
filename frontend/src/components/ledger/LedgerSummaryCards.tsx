import { DollarSign, Clock, CheckCircle2 } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import type { BankLedger, LedgerSummary } from '../../types'

function formatCurrency(val: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(val)
}

interface LedgerSummaryCardsProps {
  summary: LedgerSummary | null
  ledgerEntries: BankLedger[]
  loading: boolean
}

export function LedgerSummaryCards({
  summary,
  ledgerEntries,
  loading,
}: LedgerSummaryCardsProps) {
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
  )
}
