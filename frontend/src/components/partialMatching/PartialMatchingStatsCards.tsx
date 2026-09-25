import { FileText, DollarSign, Clock, Sparkles } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import type { PartialMatchingStatsResponse } from '../../types'

function formatCurrency(val: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val)
}

interface PartialMatchingStatsCardsProps {
  stats: PartialMatchingStatsResponse | null
  activeInvoicesCount: number
  candidatesCount: number
  loading: boolean
}

export function PartialMatchingStatsCards({
  stats,
  activeInvoicesCount,
  candidatesCount,
  loading,
}: PartialMatchingStatsCardsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <Card className="bg-card border-border/80 shadow-xs">
        <CardContent className="p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Invoices with Partial Paid</p>
            <p className="text-2xl font-bold text-foreground mt-1">
              {loading ? '...' : stats?.partial_invoices_count ?? activeInvoicesCount}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Active partial tranches</p>
          </div>
          <div className="p-2.5 rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400">
            <FileText className="h-5 w-5" />
          </div>
        </CardContent>
      </Card>

      <Card className="bg-card border-border/80 shadow-xs">
        <CardContent className="p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Collected to Date</p>
            <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
              {loading ? '...' : formatCurrency(stats?.total_partially_paid ?? 0)}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Settled partial deposits</p>
          </div>
          <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <DollarSign className="h-5 w-5" />
          </div>
        </CardContent>
      </Card>

      <Card className="bg-card border-border/80 shadow-xs">
        <CardContent className="p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Remaining Balance Due</p>
            <p className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
              {loading ? '...' : formatCurrency(stats?.total_remaining_balance ?? 0)}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Outstanding at risk</p>
          </div>
          <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
            <Clock className="h-5 w-5" />
          </div>
        </CardContent>
      </Card>

      <Card className="bg-card border-border/80 shadow-xs">
        <CardContent className="p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Candidates Awaiting Review</p>
            <p className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 mt-1">
              {loading ? '...' : candidatesCount}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">AI matches pending approval</p>
          </div>
          <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
            <Sparkles className="h-5 w-5" />
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
