import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  DollarSign,
  ArrowUpRight,
  ArrowDownRight,
  Sparkles,
  Clock,
} from 'lucide-react'
import type { CashFlowMetrics, CashBufferConfig, DataQualityReport } from '../../types'

interface CashFlowMetricCardsProps {
  metrics?: CashFlowMetrics
  cashBufferConfig?: CashBufferConfig
  dataQuality?: DataQualityReport
  currency: string
  forecastMode?: string
  forecastDays?: number
  scenario: string
}

export function CashFlowMetricCards({
  metrics,
  cashBufferConfig,
  dataQuality,
  currency,
  forecastMode,
  forecastDays = 30,
  scenario,
}: CashFlowMetricCardsProps) {
  const formatCurrency = (val: number | null | undefined) => {
    if (val === null || val === undefined) return '—'
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency === 'INR' ? 'INR' : 'USD',
      minimumFractionDigits: 2,
    }).format(val)
  }

  return (
    <div className="space-y-3">
      {/* Top 4 Primary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4">
        {/* 1. Current Cash Position */}
        <Card className="shadow-xs hover:border-cyan-500/40 transition-colors">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <div className="space-y-0.5">
              <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {metrics?.cash_position_label || 'Estimated Cash Position'}
              </CardTitle>
              <span className="text-[10px] text-muted-foreground">Opening + Inflows - Actual Outflows</span>
            </div>
            <div className="p-2 rounded-lg bg-cyan-500/10 text-cyan-500">
              <DollarSign className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-foreground font-mono">
              {formatCurrency(metrics?.current_cash_position)}
            </div>
            <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
              <Badge variant="outline" className="text-[10px] py-0 border-cyan-500/30 text-cyan-600 dark:text-cyan-400">
                Verified Inflows: {formatCurrency(metrics?.total_cash_inflows)}
              </Badge>
            </p>
          </CardContent>
        </Card>

        {/* 2. Trailing 30-Day Net Flow */}
        <Card className="shadow-xs hover:border-emerald-500/40 transition-colors">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <div className="space-y-0.5">
              <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                30-Day Net Cash Flow
              </CardTitle>
              <span className="text-[10px] text-muted-foreground">Actual Receipts vs Disbursements</span>
            </div>
            <div
              className={`p-2 rounded-lg ${
                metrics && metrics.net_cash_flow_30d >= 0
                  ? 'bg-emerald-500/10 text-emerald-500'
                  : 'bg-rose-500/10 text-rose-500'
              }`}
            >
              {metrics && metrics.net_cash_flow_30d >= 0 ? (
                <ArrowUpRight className="h-4 w-4" />
              ) : (
                <ArrowDownRight className="h-4 w-4" />
              )}
            </div>
          </CardHeader>
          <CardContent>
            <div
              className={`text-2xl font-bold tracking-tight font-mono ${
                metrics && metrics.net_cash_flow_30d >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {metrics && metrics.net_cash_flow_30d >= 0 ? '+' : ''}
              {formatCurrency(metrics?.net_cash_flow_30d)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              +{formatCurrency(metrics?.total_inflows_30d)} in • -{formatCurrency(metrics?.total_outflows_30d)} out
            </p>
          </CardContent>
        </Card>

        {/* 3. Projected Closing Cash */}
        <Card className="shadow-xs hover:border-primary/40 transition-colors">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <div className="space-y-0.5">
              <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Projected Closing Cash
              </CardTitle>
              <span className="text-[10px] text-muted-foreground">
                {forecastMode === '13w' ? 'End of Week 13' : `Day +${forecastDays}`} ({scenario.toUpperCase()})
              </span>
            </div>
            <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-500">
              <Sparkles className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-foreground font-mono">
              {formatCurrency(metrics?.projected_closing_cash)}
            </div>
            <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
              Buffer Target:{' '}
              <span className="font-semibold text-foreground">
                {formatCurrency(cashBufferConfig?.calculated_buffer_amount)}
              </span>
            </p>
          </CardContent>
        </Card>

        {/* 4. Cash Runway & Working Capital */}
        <Card className="shadow-xs hover:border-purple-500/40 transition-colors">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <div className="space-y-0.5">
              <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Cash Runway Status
              </CardTitle>
              <span className="text-[10px] text-muted-foreground">Operating Burn vs Reserves</span>
            </div>
            <div className="p-2 rounded-lg bg-purple-500/10 text-purple-500">
              <Clock className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold tracking-tight text-foreground">
              {metrics?.is_runway_infinite ? (
                <span className="text-emerald-600 dark:text-emerald-400 text-lg">Self-Sustaining</span>
              ) : (
                `${metrics?.runway_months ?? '—'} Months`
              )}
            </div>
            <p
              className="text-[11px] text-muted-foreground mt-1 truncate"
              title={metrics?.runway_display_text}
            >
              {metrics?.runway_display_text || 'Runway evaluated from actual cash position'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Secondary Quick Metrics Row (AP Liabilities & Buffer Status) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-3 rounded-xl bg-card border border-border/60 flex items-center justify-between text-xs">
          <div>
            <span className="text-muted-foreground font-medium">Pending AP Liabilities:</span>
            <div className="text-sm font-bold font-mono text-foreground mt-0.5">
              {formatCurrency(metrics?.pending_invoices_amount)}
            </div>
          </div>
          <Badge variant="outline" className="text-[10px] border-amber-500/30 text-amber-600 dark:text-amber-400">
            {metrics?.pending_invoices_count} Invoices ({metrics?.scheduled_invoices_count} Net Terms)
          </Badge>
        </div>

        <div className="p-3 rounded-xl bg-card border border-border/60 flex items-center justify-between text-xs">
          <div>
            <span className="text-muted-foreground font-medium">Configured Cash Buffer:</span>
            <div className="text-sm font-bold font-mono text-foreground mt-0.5">
              {formatCurrency(cashBufferConfig?.calculated_buffer_amount)}
            </div>
          </div>
          <Badge
            variant="outline"
            className={`text-[10px] ${
              (metrics?.projected_closing_cash ?? 0) >= (cashBufferConfig?.calculated_buffer_amount ?? 0)
                ? 'border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                : 'border-rose-500/30 text-rose-600 dark:text-rose-400'
            }`}
          >
            {(metrics?.projected_closing_cash ?? 0) >= (cashBufferConfig?.calculated_buffer_amount ?? 0)
              ? 'Buffer Secured'
              : 'Buffer Breach Risk'}
          </Badge>
        </div>

        <div className="p-3 rounded-xl bg-card border border-border/60 flex items-center justify-between text-xs">
          <div>
            <span className="text-muted-foreground font-medium">Data Quality &amp; Audit Score:</span>
            <div className="text-sm font-bold font-mono text-foreground mt-0.5">
              {dataQuality?.data_quality_score ?? 100} / 100
            </div>
          </div>
          <Badge variant="secondary" className="text-[10px] uppercase font-mono">
            {dataQuality?.status || 'Healthy'}
          </Badge>
        </div>
      </div>
    </div>
  )
}
