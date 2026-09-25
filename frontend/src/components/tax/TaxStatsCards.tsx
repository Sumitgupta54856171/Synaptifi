import React from 'react'
import { Percent, DollarSign, FileText, SlidersHorizontal } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import type { TaxSystemStats } from '../../types'

interface TaxStatsCardsProps {
  stats: TaxSystemStats | null | undefined
}

export const TaxStatsCards: React.FC<TaxStatsCardsProps> = ({ stats }) => {
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
    }).format(val || 0)
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* Total Tax Accrued */}
      <Card className="shadow-xs hover:border-primary/40 transition-colors">
        <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
          <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Total Tax Liability
          </CardTitle>
          <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-500">
            <Percent className="h-4 w-4" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold tracking-tight text-foreground">
            {stats ? formatCurrency(stats.total_tax_amount) : '$0.00'}
          </div>
          <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
              {stats?.average_tax_rate ? `${stats.average_tax_rate}%` : '18.0%'}
            </span>{' '}
            weighted average rate
          </p>
        </CardContent>
      </Card>

      {/* Net Subtotal Volume */}
      <Card className="shadow-xs hover:border-primary/40 transition-colors">
        <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
          <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Net Subtotal Volume
          </CardTitle>
          <div className="p-2 rounded-lg bg-blue-500/10 text-blue-500">
            <DollarSign className="h-4 w-4" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold tracking-tight text-foreground">
            {stats ? formatCurrency(stats.total_subtotal_amount) : '$0.00'}
          </div>
          <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
            <Badge variant="outline" className="text-[10px] py-0 px-1 border-blue-500/30 text-blue-600 dark:text-blue-400">
              Recon Basis
            </Badge>{' '}
            Target for AI Matching
          </p>
        </CardContent>
      </Card>

      {/* Gross Total Volume */}
      <Card className="shadow-xs hover:border-primary/40 transition-colors">
        <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
          <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Gross Invoiced Volume
          </CardTitle>
          <div className="p-2 rounded-lg bg-amber-500/10 text-amber-500">
            <FileText className="h-4 w-4" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold tracking-tight text-foreground">
            {stats ? formatCurrency(stats.total_gross_amount) : '$0.00'}
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Total invoiced across all active records
          </p>
        </CardContent>
      </Card>

      {/* Tax Applied Invoices Count */}
      <Card className="shadow-xs hover:border-primary/40 transition-colors">
        <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
          <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Tax-Applied Coverage
          </CardTitle>
          <div className="p-2 rounded-lg bg-purple-500/10 text-purple-500">
            <SlidersHorizontal className="h-4 w-4" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold tracking-tight text-foreground">
            {stats ? stats.tax_applied_count : 0}{' '}
            <span className="text-sm font-normal text-muted-foreground">
              / {stats ? stats.total_invoices_count : 0}
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            {stats?.general_tax_count ?? 0} General • {stats?.payment_terms_tax_count ?? 0} Payment Terms
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
