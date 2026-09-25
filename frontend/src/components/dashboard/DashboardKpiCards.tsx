import React from 'react'
import { Link } from 'react-router-dom'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { DollarSign, ShieldCheck, Clock, AlertTriangle, ArrowUpRight } from 'lucide-react'
import type { DashboardStats } from '../../types'

interface DashboardKpiCardsProps {
  loading: boolean
  totalInvoiceAmount: number
  totalInvoices: number
  reconciliationRate: number
  paidInvoices: number
  pendingInvoices: number
  exceptionInvoices: number
  stats: DashboardStats | null | undefined
}

export const DashboardKpiCards: React.FC<DashboardKpiCardsProps> = ({
  loading,
  totalInvoiceAmount,
  totalInvoices,
  reconciliationRate,
  paidInvoices,
  pendingInvoices,
  exceptionInvoices,
  stats,
}) => {
  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(val)

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4">
      {/* Total Invoiced Volume */}
      <Card className="shadow-xs border-border/80 bg-card text-card-foreground">
        <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
          <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Total Invoiced Volume
          </CardTitle>
          <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400">
            <DollarSign className="h-4 w-4" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold tracking-tight text-foreground">
            {loading ? '—' : formatCurrency(totalInvoiceAmount)}
          </div>
          <div className="flex items-center justify-between mt-1 text-xs text-muted-foreground">
            <span>{totalInvoices} Invoices Tracked</span>
            <span className="text-emerald-600 font-medium flex items-center gap-0.5">
              <ArrowUpRight className="h-3 w-3" /> Active
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Reconciled / Paid Amount */}
      <Card className="shadow-xs border-border/80 bg-card text-card-foreground">
        <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
          <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Reconciled & Paid
          </CardTitle>
          <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
            <ShieldCheck className="h-4 w-4" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">
            {loading ? '—' : `${reconciliationRate.toFixed(1)}%`}
          </div>
          <div className="flex items-center justify-between mt-1 text-xs text-muted-foreground">
            <span>{paidInvoices} Reconciled & Paid</span>
            <span className="font-semibold text-foreground">
              {stats ? formatCurrency(stats.total_ledger_amount) : '$0'}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Pending Matching */}
      <Card className="shadow-xs border-border/80 bg-card text-card-foreground">
        <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
          <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Pending Matching
          </CardTitle>
          <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400">
            <Clock className="h-4 w-4" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold tracking-tight text-amber-600 dark:text-amber-400">
            {loading ? '—' : pendingInvoices}
          </div>
          <div className="flex items-center justify-between mt-1 text-xs text-muted-foreground">
            <span>Ready for AI processing</span>
            <Link to="/reconciliation" className="text-indigo-600 hover:underline font-medium">
              Run Match →
            </Link>
          </div>
        </CardContent>
      </Card>

      {/* Exceptions & Review Queue */}
      <Card className="shadow-xs border-border/80 bg-card text-card-foreground">
        <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
          <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Exceptions Queue
          </CardTitle>
          <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400">
            <AlertTriangle className="h-4 w-4" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold tracking-tight text-rose-600 dark:text-rose-400">
            {loading ? '—' : exceptionInvoices}
          </div>
          <div className="flex items-center justify-between mt-1 text-xs text-muted-foreground">
            <span>Partial / Discrepancy</span>
            <Link to="/reconciliation" className="text-rose-600 hover:underline font-medium">
              Review →
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
