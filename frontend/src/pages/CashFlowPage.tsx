import { useEffect, useState, useCallback, useMemo } from 'react'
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { toast } from '@/components/ui/sonner'
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  ReferenceLine,
} from 'recharts'
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from '@/components/ui/chart'
import {
  TrendingUp,
  DollarSign,
  Calendar,
  ArrowUpRight,
  ArrowDownRight,
  AlertTriangle,
  Clock,
  Sparkles,
  RefreshCw,
  Download,
  Layers,
  Building2,
  ArrowRight,
  Info,
  SlidersHorizontal,
  Send,
  Zap,
} from 'lucide-react'
import { fetchCashFlowAnalytics, explainCashFlow } from '../services/cashFlowApi'
import type {
  CashFlowAnalyticsResponse,
  CashFlowForecastPoint,
  WeeklyCashFlowSummary,
  CashFlowExplainResponse,
} from '../types'

const forecastChartConfig = {
  projected_balance: {
    label: 'Projected Base Balance',
    color: '#06b6d4',
  },
  conservative_balance: {
    label: 'Conservative (-15%)',
    color: '#f59e0b',
  },
  stress_balance: {
    label: 'Stress Downside (-30%)',
    color: '#f43f5e',
  },
  optimistic_balance: {
    label: 'Optimistic (+10%)',
    color: '#10b981',
  },
} satisfies ChartConfig

const weeklyChartConfig = {
  inflow: {
    label: 'Projected Inflows',
    color: '#10b981',
  },
  outflow: {
    label: 'Projected Outflows',
    color: '#f43f5e',
  },
} satisfies ChartConfig

interface CustomTooltipProps {
  active?: boolean
  payload?: Array<{
    name?: string
    value?: number
    color?: string
    dataKey?: string
    payload?: CashFlowForecastPoint
  }>
  label?: string
  currency: string
}

function CustomForecastTooltip({ active, payload, label, currency }: CustomTooltipProps) {
  if (!active || !payload || !payload.length) return null
  const dataPoint = payload[0]?.payload

  return (
    <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-700/80 rounded-xl p-3.5 shadow-xl text-xs space-y-2 min-w-[240px]">
      <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-1.5">
        <span className="font-semibold text-slate-800 dark:text-slate-200">{label}</span>
        {dataPoint && (
          <Badge variant="outline" className="text-[10px] py-0 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400">
            Day +{dataPoint.day_offset} ({dataPoint.confidence || 'HIGH'})
          </Badge>
        )}
      </div>
      {dataPoint && (
        <div className="space-y-1.5 pt-1">
          <div className="flex justify-between items-center text-slate-700 dark:text-slate-300">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-cyan-400" />
              Base Balance:
            </span>
            <span className="font-bold text-slate-900 dark:text-white font-mono">
              {currency} {dataPoint.projected_balance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </span>
          </div>
          <div className="flex justify-between items-center text-slate-600 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              Day Inflow:
            </span>
            <span className="font-mono text-emerald-600 dark:text-emerald-400">
              +{currency} {dataPoint.projected_inflows.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </span>
          </div>
          <div className="flex justify-between items-center text-slate-600 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-rose-400" />
              Day Outflow:
            </span>
            <span className="font-mono text-rose-600 dark:text-rose-400">
              -{currency} {dataPoint.projected_outflows.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </span>
          </div>
          <div className="flex justify-between items-center text-slate-600 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-1">
            <span>Net Change:</span>
            <span
              className={`font-mono font-semibold ${
                dataPoint.net_cash_flow >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {dataPoint.net_cash_flow >= 0 ? '+' : ''}
              {currency} {dataPoint.net_cash_flow.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </span>
          </div>
          <div className="text-[10px] text-slate-500 pt-1 border-t border-slate-100 dark:border-slate-800 flex flex-col gap-0.5">
            <div className="flex justify-between">
              <span>Conservative:</span>
              <span className="font-mono text-amber-500">{currency} {dataPoint.conservative_balance.toLocaleString('en-US', { maximumFractionDigits: 0 })}</span>
            </div>
            <div className="flex justify-between">
              <span>Stress:</span>
              <span className="font-mono text-rose-400">{currency} {(dataPoint.stress_balance || 0).toLocaleString('en-US', { maximumFractionDigits: 0 })}</span>
            </div>
            <div className="flex justify-between">
              <span>Optimistic:</span>
              <span className="font-mono text-emerald-500">{currency} {dataPoint.optimistic_balance.toLocaleString('en-US', { maximumFractionDigits: 0 })}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export function CashFlowPage() {
  const [data, setData] = useState<CashFlowAnalyticsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [forecastHorizon, setForecastHorizon] = useState<'30' | '60' | '90' | '13w'>('30')
  const [consolidated, setConsolidated] = useState(false)
  const [scenario, setScenario] = useState<'base' | 'conservative' | 'stress' | 'optimistic'>('base')
  const [activeTab, setActiveTab] = useState<'forecast' | '13w_table' | 'classification' | 'variance' | 'risks' | 'ai_cfo'>('forecast')
  
  // Drill-down Modal State
  const [drilldownPoint, setDrilldownPoint] = useState<CashFlowForecastPoint | null>(null)
  const [drilldownWeek, setDrilldownWeek] = useState<WeeklyCashFlowSummary | null>(null)

  // AI CFO Interactive Q&A State
  const [aiQuery, setAiQuery] = useState('')
  const [aiLoading, setAiLoading] = useState(false)
  const [aiResponse, setAiResponse] = useState<CashFlowExplainResponse | null>(null)

  const loadData = useCallback(async (horizon: '30' | '60' | '90' | '13w', scen: 'base' | 'conservative' | 'stress' | 'optimistic', isConsolidated: boolean, isRefresh = false) => {
    if (isRefresh) setRefreshing(true)
    else setLoading(true)

    const is13w = horizon === '13w'
    const days = is13w ? 91 : parseInt(horizon, 10)
    const mode = is13w ? '13w' : 'daily'

    try {
      const res = await fetchCashFlowAnalytics({
        forecastDays: days,
        forecastMode: mode,
        scenario: scen,
        consolidated: isConsolidated,
      })
      setData(res)
      if (res?.company_id && typeof window !== 'undefined') {
        const stored = localStorage.getItem('synaptifi_active_company_id')
        if (stored !== String(res.company_id)) {
          localStorage.setItem('synaptifi_active_company_id', String(res.company_id))
        }
      }
    } catch (err: unknown) {
      console.error('Failed to load cash flow intelligence:', err)
      const msg = err instanceof Error ? err.message : 'Error syncing cash flow analytics'
      toast.error('Cash Flow Sync Failed', { description: msg })
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    loadData(forecastHorizon, scenario, consolidated)
  }, [loadData, forecastHorizon, scenario, consolidated])

  const handleRunAiExplain = async (customQuery?: string) => {
    const q = customQuery || aiQuery
    if (!q.trim()) return
    setAiLoading(true)
    try {
      const days = forecastHorizon === '13w' ? 91 : parseInt(forecastHorizon, 10)
      const res = await explainCashFlow({
        query: q,
        horizon_days: days,
        scenario: scenario,
      })
      setAiResponse(res)
    } catch (err: any) {
      toast.error(err?.message || 'Failed to generate AI CFO explanation')
    } finally {
      setAiLoading(false)
    }
  }

  const handleExport = () => {
    if (!data) return
    const exportPayload = {
      exported_at: new Date().toISOString(),
      company: data.company_name,
      currency: data.currency,
      forecast_horizon_days: data.forecast_days,
      forecast_mode: data.forecast_mode,
      scenario: data.scenario,
      scenario_assumptions: data.scenario_assumptions,
      metrics: data.metrics,
      forecast_summary: data.forecast,
      weekly_forecast: data.weekly_forecast,
      variance_analysis: data.variance_analysis,
      accuracy_metrics: data.accuracy_metrics,
      anomalies: data.anomalies,
      ap_aging: data.ap_aging,
      ar_aging: data.ar_aging,
      data_quality: data.data_quality,
    }
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `synaptifi_cash_flow_${data.forecast_mode || 'daily'}_${data.scenario}_${new Date().toISOString().slice(0, 10)}.json`
    link.click()
    URL.revokeObjectURL(url)
    toast.success('Forecast Exported', { description: 'Cash Flow Intelligence audit report downloaded as JSON.' })
  }

  // Weekly movements for bar chart
  const weeklyMovements = useMemo(() => {
    if (!data || !data.forecast) return []
    const weeks: Array<{
      name: string
      inflow: number
      outflow: number
      net: number
    }> = []

    const forecastWithoutDayZero = data.forecast.slice(1)
    const chunkSize = 7

    for (let i = 0; i < forecastWithoutDayZero.length; i += chunkSize) {
      const chunk = forecastWithoutDayZero.slice(i, i + chunkSize)
      const weekNumber = Math.floor(i / chunkSize) + 1
      const sumInflow = chunk.reduce((acc, curr) => acc + curr.projected_inflows, 0)
      const sumOutflow = chunk.reduce((acc, curr) => acc + curr.projected_outflows, 0)
      weeks.push({
        name: `W${weekNumber}`,
        inflow: Math.round(sumInflow),
        outflow: Math.round(sumOutflow),
        net: Math.round(sumInflow - sumOutflow),
      })
    }
    return weeks
  }, [data])

  const currency = data?.currency || 'USD'
  const metrics = data?.metrics

  const formatCurrency = (val: number | null | undefined) => {
    if (val === null || val === undefined) return '—'
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency === 'INR' ? 'INR' : 'USD',
      minimumFractionDigits: 2,
    }).format(val)
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Top Header & Entity Control Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/40 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20">
              <TrendingUp className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
                Cash Flow Intelligence & Predictive Treasury
                <Badge variant="outline" className="border-cyan-500/30 text-cyan-600 dark:text-cyan-400 bg-cyan-500/10 font-mono text-[10px]">
                  v2.0 Continuous
                </Badge>
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                Deterministic liquidity position, multi-horizon scenario forecasting, 13-week treasury view, and autonomous risk protection.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Multi-Company Consolidated Toggle */}
          <Button
            variant={consolidated ? 'default' : 'outline'}
            size="sm"
            onClick={() => setConsolidated(!consolidated)}
            className="gap-1.5 h-8 text-xs font-semibold shadow-xs"
            title="Consolidate cash flows across all legal entities in this organization"
          >
            <Building2 className="h-3.5 w-3.5" />
            {consolidated ? 'Consolidated Group View' : 'Single Entity View'}
          </Button>

          {/* Export JSON Audit Button */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleExport}
            disabled={!data || loading}
            className="gap-1.5 h-8 text-xs font-semibold shadow-xs"
          >
            <Download className="h-3.5 w-3.5" />
            Export Audit
          </Button>

          {/* Refresh Button */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => loadData(forecastHorizon, scenario, consolidated, true)}
            disabled={refreshing || loading}
            className="gap-1.5 h-8 text-xs font-semibold shadow-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Sync
          </Button>
        </div>
      </div>

      {/* Control Strip: Forecast Horizon & Driver-Based Scenarios */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3 bg-muted/30 border border-border/60 rounded-xl">
        {/* Horizon Selector */}
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-semibold text-muted-foreground mr-1 flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5 text-cyan-500" />
            Horizon:
          </span>
          {(['30', '60', '90', '13w'] as const).map((hz) => (
            <Button
              key={hz}
              variant={forecastHorizon === hz ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setForecastHorizon(hz)}
              className={`h-7 px-3 text-xs font-semibold rounded-lg ${
                forecastHorizon === hz
                  ? 'bg-cyan-600 hover:bg-cyan-700 text-white shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {hz === '13w' ? '13-Week Rolling' : `${hz} Days`}
            </Button>
          ))}
        </div>

        {/* Driver-Based Scenario Selector */}
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-semibold text-muted-foreground mr-1 flex items-center gap-1">
            <SlidersHorizontal className="h-3.5 w-3.5 text-amber-500" />
            Scenario:
          </span>
          {(['base', 'conservative', 'stress', 'optimistic'] as const).map((sc) => (
            <Button
              key={sc}
              variant={scenario === sc ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setScenario(sc)}
              className={`h-7 px-2.5 text-xs font-semibold capitalize rounded-lg ${
                scenario === sc
                  ? sc === 'stress'
                    ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-xs'
                    : sc === 'conservative'
                    ? 'bg-amber-600 hover:bg-amber-700 text-white shadow-xs'
                    : sc === 'optimistic'
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                    : 'bg-cyan-600 hover:bg-cyan-700 text-white shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {sc}
            </Button>
          ))}
        </div>
      </div>

      {/* Scenario Assumptions Callout */}
      {data?.scenario_assumptions && (
        <div className="px-4 py-3 bg-muted/20 border border-border/50 rounded-xl flex items-start gap-3 text-xs">
          <Info className="h-4 w-4 text-cyan-500 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-foreground uppercase tracking-wider text-[11px]">
                {data.scenario_assumptions.scenario_name} Assumptions:
              </span>
              <Badge variant="outline" className="text-[10px] py-0">
                Delay: {data.scenario_assumptions.collection_delay_days >= 0 ? `+${data.scenario_assumptions.collection_delay_days}` : data.scenario_assumptions.collection_delay_days}d
              </Badge>
              <Badge variant="outline" className="text-[10px] py-0">
                Collections: {Math.round(data.scenario_assumptions.collection_realization_rate * 100)}%
              </Badge>
              <Badge variant="outline" className="text-[10px] py-0">
                Opex: {Math.round(data.scenario_assumptions.opex_adjustment_rate * 100)}%
              </Badge>
              {data.scenario_assumptions.unexpected_expense > 0 && (
                <Badge variant="outline" className="text-[10px] py-0 border-rose-500/30 text-rose-500">
                  Buffer: {formatCurrency(data.scenario_assumptions.unexpected_expense)}
                </Badge>
              )}
            </div>
            <p className="text-muted-foreground leading-relaxed text-[11px]">
              {data.scenario_assumptions.description}
            </p>
          </div>
        </div>
      )}

      {/* TOP METRIC CARDS (Strict Cash Position Separation) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
            <div className={`p-2 rounded-lg ${metrics && metrics.net_cash_flow_30d >= 0 ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-500'}`}>
              {metrics && metrics.net_cash_flow_30d >= 0 ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}
            </div>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold tracking-tight font-mono ${metrics && metrics.net_cash_flow_30d >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
              {metrics && metrics.net_cash_flow_30d >= 0 ? '+' : ''}{formatCurrency(metrics?.net_cash_flow_30d)}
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
              <span className="text-[10px] text-muted-foreground">{data?.forecast_mode === '13w' ? 'End of Week 13' : `Day +${data?.forecast_days || 30}`} ({scenario.toUpperCase()})</span>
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
              Buffer Target: <span className="font-semibold text-foreground">{formatCurrency(data?.cash_buffer_config?.calculated_buffer_amount)}</span>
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
            <p className="text-[11px] text-muted-foreground mt-1 truncate" title={metrics?.runway_display_text}>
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
              {formatCurrency(data?.cash_buffer_config?.calculated_buffer_amount)}
            </div>
          </div>
          <Badge
            variant="outline"
            className={`text-[10px] ${
              (metrics?.projected_closing_cash ?? 0) >= (data?.cash_buffer_config?.calculated_buffer_amount ?? 0)
                ? 'border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                : 'border-rose-500/30 text-rose-600 dark:text-rose-400'
            }`}
          >
            {(metrics?.projected_closing_cash ?? 0) >= (data?.cash_buffer_config?.calculated_buffer_amount ?? 0)
              ? 'Buffer Secured'
              : 'Buffer Breach Risk'}
          </Badge>
        </div>

        <div className="p-3 rounded-xl bg-card border border-border/60 flex items-center justify-between text-xs">
          <div>
            <span className="text-muted-foreground font-medium">Data Quality & Audit Score:</span>
            <div className="text-sm font-bold font-mono text-foreground mt-0.5">
              {data?.data_quality?.data_quality_score ?? 100} / 100
            </div>
          </div>
          <Badge variant="secondary" className="text-[10px] uppercase font-mono">
            {data?.data_quality?.status || 'Healthy'}
          </Badge>
        </div>
      </div>

      {/* NAVIGATION TABS */}
      <div className="flex items-center gap-1.5 border-b border-border/60 overflow-x-auto pb-1">
        {[
          { key: 'forecast', label: 'Forecast & Visuals', icon: TrendingUp },
          { key: '13w_table', label: '13-Week Treasury Schedule', icon: Calendar },
          { key: 'classification', label: 'Cash Flow Classification', icon: Layers },
          { key: 'variance', label: 'Forecast vs Actual Variance', icon: ArrowRight },
          { key: 'risks', label: `Liquidity Risks (${data?.anomalies?.length ?? 0})`, icon: AlertTriangle },
          { key: 'ai_cfo', label: 'AI CFO Executive Assistant', icon: Sparkles },
        ].map((tab) => {
          const Icon = tab.icon
          const isActive = activeTab === tab.key
          return (
            <Button
              key={tab.key}
              variant={isActive ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setActiveTab(tab.key as any)}
              className={`h-8 px-3 text-xs font-semibold gap-1.5 shrink-0 rounded-lg ${
                isActive ? 'bg-primary text-primary-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </Button>
          )
        })}
      </div>

      {/* TAB 1: FORECAST & VISUALS */}
      {activeTab === 'forecast' && (
        <div className="space-y-6">
          {/* Main Area Chart Card */}
          <Card className="shadow-xs">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-2 gap-2">
              <div>
                <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                  Multi-Horizon Cash Position Forecast
                  <Badge variant="outline" className="font-mono text-xs border-cyan-500/30 text-cyan-600 dark:text-cyan-400">
                    {data?.forecast_mode === '13w' ? '13 Weeks' : `${data?.forecast_days || 30} Days`}
                  </Badge>
                </CardTitle>
                <CardDescription className="text-xs">
                  Continuous liquidity simulation displaying Base trajectory alongside Conservative, Stress, and Optimistic scenario bands.
                </CardDescription>
              </div>

              {/* Scenario indicator legend */}
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-cyan-500" />
                  <span className="text-muted-foreground">Base</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-amber-500" />
                  <span className="text-muted-foreground">Conservative</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-rose-500" />
                  <span className="text-muted-foreground">Stress</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  <span className="text-muted-foreground">Optimistic</span>
                </div>
              </div>
            </CardHeader>

            <CardContent className="pt-2">
              <ChartContainer config={forecastChartConfig} className="h-[340px] w-full">
                <AreaChart
                  data={data?.forecast || []}
                  margin={{ top: 10, right: 10, left: 10, bottom: 0 }}
                  onClick={(e: any) => {
                    if (e?.activePayload?.[0]?.payload) {
                      setDrilldownPoint(e.activePayload[0].payload)
                    }
                  }}
                >
                  <defs>
                    <linearGradient id="colorProjected" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="colorConservative" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.15} />
                      <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.2} />
                  <XAxis
                    dataKey="date"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    tickFormatter={(val) => {
                      if (!val) return ''
                      const d = new Date(val)
                      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
                    }}
                    stroke="#888888"
                    fontSize={11}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    tickFormatter={(val) => `$${(val / 1000).toFixed(0)}k`}
                    stroke="#888888"
                    fontSize={11}
                  />
                  <ChartTooltip content={<CustomForecastTooltip currency={currency} />} />

                  {/* Cash Buffer Reference Line */}
                  {data?.cash_buffer_config?.calculated_buffer_amount ? (
                    <ReferenceLine
                      y={data.cash_buffer_config.calculated_buffer_amount}
                      stroke="#f43f5e"
                      strokeDasharray="4 4"
                      label={{
                        value: `Buffer: ${formatCurrency(data.cash_buffer_config.calculated_buffer_amount)}`,
                        position: 'insideBottomRight',
                        fill: '#f43f5e',
                        fontSize: 10,
                      }}
                    />
                  ) : null}

                  {/* Optimistic Band */}
                  <Area
                    type="monotone"
                    dataKey="optimistic_balance"
                    stroke="#10b981"
                    strokeWidth={1.5}
                    strokeDasharray="3 3"
                    fill="none"
                  />
                  {/* Stress Downside Band */}
                  <Area
                    type="monotone"
                    dataKey="stress_balance"
                    stroke="#f43f5e"
                    strokeWidth={1.5}
                    strokeDasharray="3 3"
                    fill="none"
                  />
                  {/* Conservative Band */}
                  <Area
                    type="monotone"
                    dataKey="conservative_balance"
                    stroke="#f59e0b"
                    strokeWidth={1.5}
                    fillOpacity={1}
                    fill="url(#colorConservative)"
                  />
                  {/* Base Line */}
                  <Area
                    type="monotone"
                    dataKey="projected_balance"
                    stroke="#06b6d4"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#colorProjected)"
                  />
                </AreaChart>
              </ChartContainer>
              <div className="flex justify-between items-center text-[11px] text-muted-foreground mt-2 px-1">
                <span>Tip: Click on any chart point to inspect the underlying daily source transactions.</span>
                <span className="font-mono text-cyan-600 dark:text-cyan-400">Horizon: {data?.forecast?.length ? data.forecast.length - 1 : 0} days</span>
              </div>
            </CardContent>
          </Card>

          {/* Weekly Inflow vs Outflow Bar Chart */}
          <Card className="shadow-xs">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-bold text-foreground">
                Weekly Net Cash Movement Distribution
              </CardTitle>
              <CardDescription className="text-xs">
                Aggregated 7-day projected cash receipts versus scheduled disbursements.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ChartContainer config={weeklyChartConfig} className="h-[220px] w-full">
                <BarChart data={weeklyMovements} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.2} />
                  <XAxis dataKey="name" tickLine={false} axisLine={false} stroke="#888888" fontSize={11} />
                  <YAxis tickLine={false} axisLine={false} stroke="#888888" fontSize={11} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                  <Bar dataKey="inflow" fill="#10b981" radius={[4, 4, 0, 0]} name="Projected Inflows" />
                  <Bar dataKey="outflow" fill="#f43f5e" radius={[4, 4, 0, 0]} name="Projected Outflows" />
                </BarChart>
              </ChartContainer>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 2: 13-WEEK ROLLING TREASURY SCHEDULE */}
      {activeTab === '13w_table' && (
        <Card className="shadow-xs">
          <CardHeader className="border-b border-border/40 p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                  13-Week Rolling Cash Flow Schedule
                  <Badge variant="secondary" className="font-mono text-xs">
                    {data?.weekly_forecast?.length || 0} Weeks Active
                  </Badge>
                </CardTitle>
                <CardDescription className="text-xs">
                  Standard treasury planning model showing opening cash, operating flows, net variance, and buffer surplus/deficit per week.
                </CardDescription>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-[80px]">Week</TableHead>
                    <TableHead>Dates</TableHead>
                    <TableHead className="text-right">Opening Cash</TableHead>
                    <TableHead className="text-right">Operating Inflows</TableHead>
                    <TableHead className="text-right">Operating Outflows</TableHead>
                    <TableHead className="text-right">Net Flow</TableHead>
                    <TableHead className="text-right">Closing Cash</TableHead>
                    <TableHead className="text-right">Cash Buffer</TableHead>
                    <TableHead className="text-center">Buffer Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data?.weekly_forecast || []).map((w) => (
                    <TableRow key={w.week_number} className="hover:bg-muted/40 transition-colors">
                      <TableCell className="font-mono font-bold text-xs">
                        Week {w.week_number}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                        {w.start_date.slice(5)} to {w.end_date.slice(5)}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs">
                        {formatCurrency(w.opening_cash)}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        +{formatCurrency(w.operating_inflows)}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs font-semibold text-rose-600 dark:text-rose-400">
                        -{formatCurrency(w.operating_outflows)}
                      </TableCell>
                      <TableCell className={`text-right font-mono text-xs font-bold ${w.net_cash_flow >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                        {w.net_cash_flow >= 0 ? '+' : ''}{formatCurrency(w.net_cash_flow)}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs font-bold text-foreground">
                        {formatCurrency(w.closing_cash)}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs text-muted-foreground">
                        {formatCurrency(w.cash_buffer)}
                      </TableCell>
                      <TableCell className="text-center">
                        {w.is_buffer_breached ? (
                          <Badge variant="destructive" className="text-[10px] gap-1">
                            <AlertTriangle className="h-2.5 w-2.5" /> Deficit {formatCurrency(Math.abs(w.buffer_surplus_deficit))}
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="border-emerald-500/30 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 text-[10px]">
                            Surplus +{formatCurrency(w.buffer_surplus_deficit)}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          onClick={() => setDrilldownWeek(w)}
                        >
                          Drill Down
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB 3: CASH FLOW CLASSIFICATION */}
      {activeTab === 'classification' && (
        <Card className="shadow-xs">
          <CardHeader className="border-b border-border/40 p-4 sm:p-5">
            <CardTitle className="text-base font-bold text-foreground">
              Cash Flow Classification Layer
            </CardTitle>
            <CardDescription className="text-xs">
              Strict multi-tier breakdown across Operating, Investing, Financing, and Unclassified cash flows.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Category</TableHead>
                  <TableHead>Activity Class</TableHead>
                  <TableHead className="text-right">Cash Inflow</TableHead>
                  <TableHead className="text-right">Cash Outflow</TableHead>
                  <TableHead className="text-right">Net Flow</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data?.category_breakdown || []).map((cat, idx) => (
                  <TableRow key={idx}>
                    <TableCell className="font-semibold text-xs text-foreground">
                      {cat.category}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={`text-[10px] capitalize ${
                          cat.classification === 'operating'
                            ? 'border-blue-500/30 text-blue-600 dark:text-blue-400'
                            : cat.classification === 'investing'
                            ? 'border-purple-500/30 text-purple-600 dark:text-purple-400'
                            : cat.classification === 'financing'
                            ? 'border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                            : 'border-amber-500/30 text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {cat.classification || 'operating'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs text-emerald-600 dark:text-emerald-400">
                      {cat.inflow > 0 ? `+${formatCurrency(cat.inflow)}` : '—'}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs text-rose-600 dark:text-rose-400">
                      {cat.outflow > 0 ? `-${formatCurrency(cat.outflow)}` : '—'}
                    </TableCell>
                    <TableCell className={`text-right font-mono text-xs font-bold ${cat.net >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                      {cat.net >= 0 ? '+' : ''}{formatCurrency(cat.net)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* TAB 4: FORECAST VS ACTUAL VARIANCE */}
      {activeTab === 'variance' && (
        <Card className="shadow-xs">
          <CardHeader className="border-b border-border/40 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base font-bold text-foreground">
                Forecast vs Actual Variance Analysis
              </CardTitle>
              <CardDescription className="text-xs">
                Continuous backtesting comparing forecasted predictions against cleared bank ledger deposits and disbursements.
              </CardDescription>
            </div>
            {data?.accuracy_metrics && (
              <Badge variant="secondary" className="font-mono text-xs">
                {data.accuracy_metrics.status === 'sufficient_data'
                  ? `Accuracy: ${data.accuracy_metrics.horizon_30d_accuracy_pct}% (MAPE: ${data.accuracy_metrics.mape_pct}%)`
                  : 'Insufficient historical data'}
              </Badge>
            )}
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Forecast Inflow</TableHead>
                    <TableHead className="text-right">Actual Inflow</TableHead>
                    <TableHead className="text-right">Inflow Variance</TableHead>
                    <TableHead className="text-right">Forecast Outflow</TableHead>
                    <TableHead className="text-right">Actual Outflow</TableHead>
                    <TableHead className="text-right">Outflow Variance</TableHead>
                    <TableHead className="text-right">Net Variance</TableHead>
                    <TableHead>Variance Explanation</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data?.variance_analysis || []).map((v, idx) => (
                    <TableRow key={idx}>
                      <TableCell className="font-mono text-xs whitespace-nowrap">{v.period_label}</TableCell>
                      <TableCell className="text-right font-mono text-xs">{formatCurrency(v.forecast_inflow)}</TableCell>
                      <TableCell className="text-right font-mono text-xs font-semibold text-foreground">{formatCurrency(v.actual_inflow)}</TableCell>
                      <TableCell className={`text-right font-mono text-xs ${v.inflow_variance >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {v.inflow_variance >= 0 ? '+' : ''}{formatCurrency(v.inflow_variance)}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs">{formatCurrency(v.forecast_outflow)}</TableCell>
                      <TableCell className="text-right font-mono text-xs font-semibold text-foreground">{formatCurrency(v.actual_outflow)}</TableCell>
                      <TableCell className={`text-right font-mono text-xs ${v.outflow_variance <= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {v.outflow_variance >= 0 ? '+' : ''}{formatCurrency(v.outflow_variance)}
                      </TableCell>
                      <TableCell className={`text-right font-mono text-xs font-bold ${v.net_variance >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {v.net_variance >= 0 ? '+' : ''}{formatCurrency(v.net_variance)}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground max-w-[260px] truncate" title={v.explanation}>
                        {v.explanation}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB 5: LIQUIDITY RISK CENTER (12 Deterministic Checks) */}
      {activeTab === 'risks' && (
        <div className="space-y-4">
          <div className="p-4 bg-muted/20 border border-border/50 rounded-xl flex items-center justify-between text-xs">
            <div>
              <span className="font-semibold text-foreground">Continuous Liquidity Guard:</span>
              <p className="text-muted-foreground mt-0.5">
                Deterministic detection evaluating reserve breaches, overdraft risks, vendor concentration, unusual outflows, and runway constraints.
              </p>
            </div>
            <Badge variant="outline" className="border-cyan-500/30 text-cyan-600 dark:text-cyan-400">
              12 Active Safeguards
            </Badge>
          </div>

          <div className="grid grid-cols-1 gap-3.5">
            {(data?.anomalies || []).map((anomaly) => (
              <Card
                key={anomaly.id}
                className={`border shadow-xs ${
                  anomaly.severity === 'critical'
                    ? 'border-rose-500/40 bg-rose-50/20 dark:bg-rose-950/10'
                    : anomaly.severity === 'warning'
                    ? 'border-amber-500/40 bg-amber-50/20 dark:bg-amber-950/10'
                    : anomaly.severity === 'success'
                    ? 'border-emerald-500/40 bg-emerald-50/20 dark:bg-emerald-950/10'
                    : 'border-border'
                }`}
              >
                <CardContent className="p-4 sm:p-5 flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-2 flex-1">
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          anomaly.severity === 'critical'
                            ? 'destructive'
                            : anomaly.severity === 'warning'
                            ? 'default'
                            : 'secondary'
                        }
                        className="text-[10px] uppercase font-mono"
                      >
                        {anomaly.severity}
                      </Badge>
                      <h4 className="font-bold text-sm text-foreground">{anomaly.title}</h4>
                    </div>

                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {anomaly.description}
                    </p>

                    {anomaly.evidence && (
                      <div className="p-2 rounded-md bg-muted/50 text-[11px] text-foreground font-mono">
                        Evidence: {anomaly.evidence}
                      </div>
                    )}

                    <div className="flex items-center gap-1.5 text-xs text-primary font-medium">
                      <Zap className="h-3.5 w-3.5 text-cyan-500 shrink-0" />
                      <span>Recommended Action: {anomaly.recommended_action}</span>
                    </div>
                  </div>

                  {anomaly.affected_amount ? (
                    <div className="text-right shrink-0">
                      <span className="text-[10px] uppercase font-medium text-muted-foreground">Impact Amount</span>
                      <div className="text-lg font-bold font-mono text-foreground">
                        {formatCurrency(anomaly.affected_amount)}
                      </div>
                      {anomaly.affected_date && (
                        <span className="text-[10px] text-muted-foreground">Due: {anomaly.affected_date}</span>
                      )}
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* TAB 6: AI CFO EXECUTIVE ASSISTANT */}
      {activeTab === 'ai_cfo' && (
        <div className="space-y-6">
          <Card className="shadow-xs border-cyan-500/30">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-cyan-500" />
                AI CFO Treasury Intelligence Agent
              </CardTitle>
              <CardDescription className="text-xs">
                Ask executive natural-language questions about cash flow trajectories, runway, or upcoming payment obligations.
                The assistant cites verified records and explicit forecast assumptions.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                <Input
                  placeholder="e.g., Why will cash decrease next week? Explain our cash runway."
                  value={aiQuery}
                  onChange={(e) => setAiQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleRunAiExplain()
                  }}
                  className="text-xs sm:text-sm h-10"
                />
                <Button
                  onClick={() => handleRunAiExplain()}
                  disabled={aiLoading || !aiQuery.trim()}
                  className="gap-2 bg-cyan-600 hover:bg-cyan-700 text-white shrink-0"
                >
                  {aiLoading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  Ask CFO
                </Button>
              </div>

              {/* Sample Prompts */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-[11px] text-muted-foreground">Suggested Inquiries:</span>
                {[
                  'Why will cash decrease next week?',
                  'Explain our cash runway and burn rate',
                  'What are the largest upcoming payment spikes?',
                  'How does the stress scenario impact our cash buffer?',
                ].map((sample) => (
                  <Button
                    key={sample}
                    variant="outline"
                    size="sm"
                    className="h-6 text-[10px] px-2 text-muted-foreground hover:text-foreground"
                    onClick={() => {
                      setAiQuery(sample)
                      handleRunAiExplain(sample)
                    }}
                  >
                    {sample}
                  </Button>
                ))}
              </div>

              {/* AI CFO Response Display */}
              {aiResponse && (
                <div className="p-4 sm:p-5 rounded-xl bg-card border border-border space-y-4 animate-in fade-in duration-300">
                  <div className="flex items-center justify-between border-b border-border/60 pb-2">
                    <span className="font-semibold text-xs text-foreground flex items-center gap-1.5">
                      <Sparkles className="h-4 w-4 text-cyan-500" />
                      Executive Treasury Briefing
                    </span>
                    <Badge variant="outline" className="text-[10px] font-mono">
                      As of {aiResponse.as_of_date}
                    </Badge>
                  </div>

                  <div className="p-3 bg-muted/30 rounded-lg text-xs font-medium text-foreground leading-relaxed">
                    {aiResponse.executive_summary}
                  </div>

                  <div className="text-xs text-muted-foreground whitespace-pre-line leading-relaxed">
                    {aiResponse.detailed_answer}
                  </div>

                  {/* Facts vs Predictions breakdown */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                    <div className="p-3 rounded-lg bg-emerald-50/20 dark:bg-emerald-950/10 border border-emerald-500/20 space-y-1.5">
                      <h5 className="font-bold text-[11px] text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
                        Verified Actual Financial Facts:
                      </h5>
                      <ul className="list-disc list-inside text-[11px] text-muted-foreground space-y-1">
                        {aiResponse.facts.map((f, i) => (
                          <li key={i}>{f}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="p-3 rounded-lg bg-cyan-50/20 dark:bg-cyan-950/10 border border-cyan-500/20 space-y-1.5">
                      <h5 className="font-bold text-[11px] text-cyan-600 dark:text-cyan-400 uppercase tracking-wider">
                        Forward-Looking Forecast Projections:
                      </h5>
                      <ul className="list-disc list-inside text-[11px] text-muted-foreground space-y-1">
                        {aiResponse.predictions.map((p, i) => (
                          <li key={i}>{p}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Citations */}
                  {aiResponse.citations && aiResponse.citations.length > 0 && (
                    <div className="pt-2">
                      <h5 className="font-semibold text-xs text-foreground mb-2">Referenced Source Records:</h5>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {aiResponse.citations.map((c, i) => (
                          <div key={i} className="p-2.5 rounded-lg bg-muted/40 border border-border/50 text-[11px] flex justify-between items-center">
                            <div>
                              <span className="font-mono font-semibold text-foreground">{c.reference}</span>
                              <p className="text-muted-foreground text-[10px] truncate max-w-[200px]">{c.description}</p>
                            </div>
                            <span className="font-mono font-bold text-foreground">{formatCurrency(c.amount)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* DRILL-DOWN TRACEABILITY MODAL (Daily Point) */}
      <Dialog open={!!drilldownPoint} onOpenChange={(open) => !open && setDrilldownPoint(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-cyan-500" />
              Day {drilldownPoint?.day_offset}: {drilldownPoint?.date}
            </DialogTitle>
            <DialogDescription>
              Deterministic audit trace of all transactions and obligations driving this forecast position.
            </DialogDescription>
          </DialogHeader>

          {drilldownPoint && (
            <div className="space-y-4 py-2 text-xs">
              <div className="grid grid-cols-3 gap-2 p-3 bg-muted/40 rounded-lg text-center font-mono">
                <div>
                  <span className="text-[10px] text-muted-foreground">Inflows</span>
                  <div className="font-bold text-emerald-600">+{formatCurrency(drilldownPoint.projected_inflows)}</div>
                </div>
                <div>
                  <span className="text-[10px] text-muted-foreground">Outflows</span>
                  <div className="font-bold text-rose-600">-{formatCurrency(drilldownPoint.projected_outflows)}</div>
                </div>
                <div>
                  <span className="text-[10px] text-muted-foreground">Closing</span>
                  <div className="font-bold text-foreground">{formatCurrency(drilldownPoint.projected_balance)}</div>
                </div>
              </div>

              <div className="space-y-2">
                <span className="font-semibold text-foreground">Underlying Source Traces ({drilldownPoint.trace_items?.length || 0}):</span>
                {drilldownPoint.trace_items && drilldownPoint.trace_items.length > 0 ? (
                  <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
                    {drilldownPoint.trace_items.map((t) => (
                      <div key={t.id} className="p-2.5 rounded-lg border border-border/60 bg-card space-y-1">
                        <div className="flex justify-between items-center">
                          <span className="font-mono font-semibold text-foreground">{t.source_ref || t.source_type}</span>
                          <span className={`font-mono font-bold ${t.flow_type === 'inflow' ? 'text-emerald-600' : 'text-rose-600'}`}>
                            {t.flow_type === 'inflow' ? '+' : '-'}{formatCurrency(t.amount)}
                          </span>
                        </div>
                        <p className="text-[11px] text-muted-foreground">{t.description}</p>
                        <div className="flex items-center gap-2 text-[10px] text-muted-foreground pt-0.5">
                          <Badge variant="outline" className="text-[9px] py-0">{t.category}</Badge>
                          <Badge variant="outline" className="text-[9px] py-0">{t.confidence} Confidence</Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground text-xs">No discrete scheduled events. Follows baseline operational run-rate.</p>
                )}
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setDrilldownPoint(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DRILL-DOWN MODAL (Weekly Summary) */}
      <Dialog open={!!drilldownWeek} onOpenChange={(open) => !open && setDrilldownWeek(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Week {drilldownWeek?.week_number} Treasury Breakdown</DialogTitle>
            <DialogDescription>
              {drilldownWeek?.start_date} to {drilldownWeek?.end_date}
            </DialogDescription>
          </DialogHeader>

          {drilldownWeek && (
            <div className="space-y-3 py-2 text-xs">
              <div className="p-3 bg-muted/40 rounded-lg space-y-1.5 font-mono">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Opening Cash:</span>
                  <span className="font-bold">{formatCurrency(drilldownWeek.opening_cash)}</span>
                </div>
                <div className="flex justify-between text-emerald-600">
                  <span>Operating Inflows:</span>
                  <span>+{formatCurrency(drilldownWeek.operating_inflows)}</span>
                </div>
                <div className="flex justify-between text-rose-600">
                  <span>Operating Outflows:</span>
                  <span>-{formatCurrency(drilldownWeek.operating_outflows)}</span>
                </div>
                <div className="flex justify-between border-t border-border pt-1">
                  <span className="font-semibold text-foreground">Closing Cash:</span>
                  <span className="font-bold text-foreground">{formatCurrency(drilldownWeek.closing_cash)}</span>
                </div>
                <div className="flex justify-between text-[11px] text-muted-foreground pt-1">
                  <span>Cash Buffer Target:</span>
                  <span>{formatCurrency(drilldownWeek.cash_buffer)}</span>
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setDrilldownWeek(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
