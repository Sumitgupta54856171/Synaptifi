import { History, DollarSign, XCircle } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import type { Invoice } from '../../types'

function formatCurrency(val: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(val)
}

interface HistoryMetricCardsProps {
  invoices: Invoice[]
  loading: boolean
}

export function HistoryMetricCards({ invoices, loading }: HistoryMetricCardsProps) {
  const paidList = invoices.filter((i) => i.status === 'paid')
  const totalPaidVolume = paidList.reduce((sum, i) => sum + (i.amount || 0), 0)
  const rejectedCount = invoices.filter((i) => i.status === 'rejected').length

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <Card className="shadow-xs border-border/80">
        <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
          <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Total Resolved
          </CardTitle>
          <div className="p-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600">
            <History className="h-4 w-4" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold tracking-tight">
            {loading ? '—' : invoices.length}
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Finalized lifecycle invoices
          </p>
        </CardContent>
      </Card>

      <Card className="shadow-xs border-border/80">
        <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
          <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Total Paid Volume
          </CardTitle>
          <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600">
            <DollarSign className="h-4 w-4" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">
            {loading ? '—' : formatCurrency(totalPaidVolume)}
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            {paidList.length} approved / auto-reconciled
          </p>
        </CardContent>
      </Card>

      <Card className="shadow-xs border-border/80">
        <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
          <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Rejected Invoices
          </CardTitle>
          <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600">
            <XCircle className="h-4 w-4" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold tracking-tight text-rose-600 dark:text-rose-400">
            {loading ? '—' : rejectedCount}
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Disputed or blocked by human review
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
