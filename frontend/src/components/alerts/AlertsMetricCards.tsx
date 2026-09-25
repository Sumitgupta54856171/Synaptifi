import React from 'react'
import {
  ShieldAlert,
  AlertCircle,
  Clock,
  CheckCircle2,
  ArrowUpRight,
} from 'lucide-react'
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card'
import type { AlertIssueListResponse } from '../../types'

interface AlertsMetricCardsProps {
  data: AlertIssueListResponse | null | undefined
}

export const AlertsMetricCards: React.FC<AlertsMetricCardsProps> = ({ data }) => {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 lg:gap-4">
      <Card className="border-border shadow-xs hover:shadow-sm transition-shadow">
        <CardHeader className="pb-2">
          <CardDescription className="text-xs uppercase font-medium flex items-center justify-between">
            Total Tracked
            <ShieldAlert className="h-4 w-4 text-muted-foreground" />
          </CardDescription>
          <CardTitle className="text-2xl font-bold text-foreground">
            {data?.total_issues ?? 0}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-muted-foreground">All evaluated invoices</p>
        </CardContent>
      </Card>

      <Card className="border-border shadow-xs bg-amber-500/5 dark:bg-amber-500/10 border-amber-500/20 hover:shadow-sm transition-shadow">
        <CardHeader className="pb-2">
          <CardDescription className="text-xs uppercase font-medium text-amber-700 dark:text-amber-400 flex items-center justify-between">
            Open / Unresolved
            <AlertCircle className="h-4 w-4 text-amber-600" />
          </CardDescription>
          <CardTitle className="text-2xl font-bold text-amber-700 dark:text-amber-400">
            {data?.open_count ?? 0}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-amber-600/80 dark:text-amber-400/80">Pending human resolution</p>
        </CardContent>
      </Card>

      <Card className="border-border shadow-xs bg-rose-500/5 dark:bg-rose-500/10 border-rose-500/20 hover:shadow-sm transition-shadow">
        <CardHeader className="pb-2">
          <CardDescription className="text-xs uppercase font-medium text-rose-700 dark:text-rose-400 flex items-center justify-between">
            Overdue &gt; 48 Hours
            <Clock className="h-4 w-4 text-rose-600" />
          </CardDescription>
          <CardTitle className="text-2xl font-bold text-rose-700 dark:text-rose-400">
            {data?.overdue_48h_count ?? 0}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-rose-600/80 dark:text-rose-400/80">Urgent escalation required</p>
        </CardContent>
      </Card>

      <Card className="border-border shadow-xs hover:shadow-sm transition-shadow">
        <CardHeader className="pb-2">
          <CardDescription className="text-xs uppercase font-medium flex items-center justify-between">
            Resolved Issues
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </CardDescription>
          <CardTitle className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {data?.resolved_count ?? 0}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-muted-foreground">Marked paid &amp; cleared</p>
        </CardContent>
      </Card>

      <Card className="border-border shadow-xs bg-indigo-500/5 dark:bg-indigo-500/10 border-indigo-500/20 hover:shadow-sm transition-shadow">
        <CardHeader className="pb-2">
          <CardDescription className="text-xs uppercase font-medium text-indigo-700 dark:text-indigo-400 flex items-center justify-between">
            Capital at Risk
            <ArrowUpRight className="h-4 w-4 text-indigo-600" />
          </CardDescription>
          <CardTitle className="text-2xl font-bold text-indigo-700 dark:text-indigo-400">
            ${(data?.total_at_risk_amount ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-indigo-600/80 dark:text-indigo-400/80">Open discrepancy exposure</p>
        </CardContent>
      </Card>
    </div>
  )
}
