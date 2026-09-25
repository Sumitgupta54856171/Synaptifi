import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Building2, Calendar, AlertTriangle, Sparkles } from 'lucide-react'
import type { DashboardStats } from '../../types'

interface ReconciliationStatsCardsProps {
  stats: DashboardStats | null
  loadingStats: boolean
}

export function ReconciliationStatsCards({
  stats,
  loadingStats,
}: ReconciliationStatsCardsProps) {
  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val)

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {/* Total Invoices */}
      <Card className="shadow-xs border-border/80">
        <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
          <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Total Invoices
          </CardTitle>
          <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600">
            <Building2 className="h-4 w-4" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold tracking-tight">
            {loadingStats ? '—' : stats?.total_invoices ?? 0}
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Volume: {stats ? formatCurrency(stats.total_invoice_amount) : '$0.00'}
          </p>
        </CardContent>
      </Card>

      {/* Pending Invoices */}
      <Card className="shadow-xs border-border/80">
        <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
          <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Pending Matching
          </CardTitle>
          <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-600">
            <Calendar className="h-4 w-4" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold tracking-tight text-amber-600 dark:text-amber-400">
            {loadingStats ? '—' : stats?.pending_count ?? 0}
          </div>
          <p className="text-xs text-muted-foreground mt-1">Awaiting next AI reconciliation run</p>
        </CardContent>
      </Card>

      {/* Action Required: Exceptions */}
      <Card className="shadow-xs border-border/80">
        <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
          <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Review Queue
          </CardTitle>
          <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600">
            <AlertTriangle className="h-4 w-4" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold tracking-tight text-rose-600 dark:text-rose-400">
            {loadingStats ? '—' : stats?.exception_count ?? 0}
          </div>
          <p className="text-xs text-muted-foreground mt-1">Exceptions requiring CFO review below</p>
        </CardContent>
      </Card>

      {/* Reconciliation Success Rate */}
      <Card className="shadow-xs border-border/80">
        <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
          <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Auto-Match Rate
          </CardTitle>
          <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600">
            <Sparkles className="h-4 w-4" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">
            {loadingStats ? '—' : `${stats?.reconciliation_rate_percent.toFixed(1) ?? 0}%`}
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            {stats?.paid_count ?? 0} invoices paid &amp; reconciled
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
