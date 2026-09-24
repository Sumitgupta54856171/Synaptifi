import { useEffect, useState, useCallback, useMemo } from 'react'
import { Link } from 'react-router-dom'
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
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  type ChartConfig,
} from '@/components/ui/chart'
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Calendar,
  ArrowUpRight,
  ArrowDownRight,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  Clock,
  Sparkles,
  RefreshCw,
  Download,
  Layers,
  Building2,
  ShieldCheck,
  ShieldAlert,
  ArrowRight,
  Info,
  Landmark,
  FileText,
} from 'lucide-react'
import { fetchCashFlowAnalytics } from '../services/api'
import type {
  CashFlowAnalyticsResponse,
  CashFlowForecastPoint,
  CashFlowAnomaly,
} from '../types'

const forecastChartConfig = {
  projected_balance: {
    label: 'Projected Balance',
    color: '#06b6d4',
  },
  conservative_balance: {
    label: 'Conservative Balance',
    color: '#f43f5e',
  },
  optimistic_balance: {
    label: 'Optimistic Balance',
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
    <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-700/80 rounded-xl p-3.5 shadow-xl text-xs space-y-2 min-w-[220px]">
      <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-1.5">
        <span className="font-semibold text-slate-800 dark:text-slate-200">{label}</span>
        {dataPoint && (
          <Badge variant="outline" className="text-[10px] py-0 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400">
            Day +{dataPoint.day_offset}
          </Badge>
        )}
      </div>
      {dataPoint && (
        <div className="space-y-1.5 pt-1">
          <div className="flex justify-between items-center text-slate-700 dark:text-slate-300">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-cyan-400" />
              Projected Balance:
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
          <div className="text-[10px] text-slate-500 pt-1 flex justify-between">
            <span>Conservative: {currency} {dataPoint.conservative_balance.toLocaleString('en-US', { maximumFractionDigits: 0 })}</span>
            <span>Optimistic: {currency} {dataPoint.optimistic_balance.toLocaleString('en-US', { maximumFractionDigits: 0 })}</span>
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
  const [forecastDays, setForecastDays] = useState<30 | 60 | 90>(30)
  const [consolidated, setConsolidated] = useState(false)
  const [activeScenario, setActiveScenario] = useState<'base' | 'conservative' | 'optimistic'>('base')
  const [tablePage, setTablePage] = useState(1)
  const pageSize = 10

  const loadData = useCallback(async (horizon: 30 | 60 | 90, isConsolidated: boolean, isRefresh = false) => {
    if (isRefresh) setRefreshing(true)
    else setLoading(true)

    try {
      const res = await fetchCashFlowAnalytics(horizon, isConsolidated)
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
    loadData(forecastDays, consolidated)
  }, [loadData, forecastDays, consolidated])

  const handleExport = () => {
    if (!data) return
    const exportPayload = {
      exported_at: new Date().toISOString(),
      company: data.company_name,
      currency: data.currency,
      forecast_horizon_days: data.forecast_days,
      metrics: data.metrics,
      forecast_summary: data.forecast,
      anomalies: data.anomalies,
      ap_aging: data.ap_aging,
      ar_aging: data.ar_aging,
    }
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `synaptifi_cash_flow_forecast_${data.forecast_days}d_${new Date().toISOString().slice(0, 10)}.json`
    link.click()
    URL.revokeObjectURL(url)
    toast.success('Forecast Exported', { description: 'Cash Flow Intelligence report downloaded as JSON.' })
  }

  // Weekly Aggregation for Inflow vs Outflow Bar Chart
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
        name: `Wk ${weekNumber}`,
        inflow: Math.round(sumInflow),
        outflow: Math.round(sumOutflow),
        net: Math.round(sumInflow - sumOutflow),
      })
    }
    return weeks
  }, [data])

  // Paginated Forecast Table
  const paginatedForecast = useMemo(() => {
    if (!data?.forecast) return []
    const start = (tablePage - 1) * pageSize
    return data.forecast.slice(start, start + pageSize)
  }, [data, tablePage])

  const totalPages = useMemo(() => {
    if (!data?.forecast) return 1
    return Math.ceil(data.forecast.length / pageSize)
  }, [data])

  const currencySymbol = useMemo(() => {
    const cur = data?.currency || 'USD'
    if (cur === 'EUR') return '€'
    if (cur === 'GBP') return '£'
    if (cur === 'INR') return '₹'
    return '$'
  }, [data?.currency])

  if (loading && !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-10 bg-slate-200 dark:bg-slate-800 rounded-lg w-1/3" />
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-32 bg-slate-200 dark:bg-slate-800 rounded-xl" />
          ))}
        </div>
        <div className="h-96 bg-slate-200 dark:bg-slate-800 rounded-xl" />
      </div>
    )
  }

  const metrics = data?.metrics

  return (
    <div className="space-y-6">
      {/* Header with Title, Entity Scope, and Action Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Cash Flow Intelligence
            </h1>
            <Badge
              variant="outline"
              className="bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border-cyan-300 dark:border-cyan-800 flex items-center gap-1 font-mono text-xs"
            >
              <Sparkles className="w-3 h-3" />
              Predictive AI
            </Badge>
            {data?.company_name && (
              <Badge
                variant="secondary"
                className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center gap-1"
              >
                <Building2 className="w-3 h-3" />
                {data.company_name} ({data.currency})
              </Badge>
            )}
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Dynamic liquidity projection, net burn runway, AR/AP aging distribution, and autonomous cash anomaly protection.
          </p>
        </div>

        {/* Action Controls: 30/60/90 Day Horizon, Consolidated View, Refresh, Export */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Horizon Selector */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800/80 p-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs">
            <span className="px-2 text-slate-500 font-medium hidden sm:inline flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" /> Horizon:
            </span>
            {([30, 60, 90] as const).map((days) => (
              <button
                key={days}
                onClick={() => setForecastDays(days)}
                className={`px-3 py-1.5 rounded-md font-medium transition-all ${
                  forecastDays === days
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm border border-slate-200 dark:border-slate-700'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {days}d
              </button>
            ))}
          </div>

          {/* Consolidated Group Toggle */}
          <Button
            variant={consolidated ? 'default' : 'outline'}
            size="sm"
            onClick={() => setConsolidated(!consolidated)}
            className={`text-xs gap-1.5 ${
              consolidated
                ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                : 'border-slate-200 dark:border-slate-700'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Consolidated</span>
          </Button>

          {/* Refresh Button */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => loadData(forecastDays, consolidated, true)}
            disabled={refreshing}
            className="text-xs gap-1.5 border-slate-200 dark:border-slate-700"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Sync</span>
          </Button>

          {/* Export Report */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleExport}
            className="text-xs gap-1.5 border-slate-200 dark:border-slate-700"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
          </Button>
        </div>
      </div>

      {/* Zero-State Informational Banner when no transactions exist */}
      {data && !data.has_data && (
        <div className="p-4 rounded-xl border bg-slate-500/10 border-slate-500/20 text-slate-800 dark:text-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <Info className="h-5 w-5 text-cyan-600 dark:text-cyan-400 shrink-0" />
            <div>
              <p className="font-semibold text-sm">No Financial Activity Detected</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                All metrics are at 0.00 baseline with no demo or mock data. Upload bank statements or import invoices to activate live predictive treasury intelligence.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link to="/ledger">
              <Button size="sm" variant="outline" className="text-xs h-8 gap-1.5 border-slate-300 dark:border-slate-700">
                <Landmark className="w-3.5 h-3.5" />
                Upload Statements
              </Button>
            </Link>
            <Link to="/invoices">
              <Button size="sm" className="bg-cyan-600 hover:bg-cyan-700 text-white text-xs h-8 gap-1.5 font-semibold">
                <FileText className="w-3.5 h-3.5" />
                Add Invoices
              </Button>
            </Link>
          </div>
        </div>
      )}

      {/* 5-Card Executive Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Metric 1: Liquid Cash Reserves */}
        <Card className="border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 backdrop-blur shadow-sm hover:border-slate-300 dark:hover:border-slate-700 transition">
          <CardHeader className="p-4 pb-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Liquid Reserves
              </span>
              <div className="p-2 bg-cyan-100 dark:bg-cyan-950/80 text-cyan-600 dark:text-cyan-400 rounded-lg">
                <DollarSign className="w-4 h-4" />
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
              {currencySymbol}
              {metrics?.current_cash_balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
              <span>Reserve Baseline:</span>
              <span className="font-mono text-slate-700 dark:text-slate-300">
                {currencySymbol}
                {metrics?.safety_reserve_threshold.toLocaleString('en-US', { maximumFractionDigits: 0 })}
              </span>
            </div>
            <div className="mt-1.5">
              {!data?.has_data ? (
                <Badge variant="outline" className="text-[10px] py-0 border-slate-300 dark:border-slate-700 text-slate-500">
                  No Data Recorded
                </Badge>
              ) : metrics && metrics.current_cash_balance >= metrics.safety_reserve_threshold ? (
                <Badge variant="outline" className="text-[10px] py-0 border-emerald-300 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40">
                  <CheckCircle2 className="w-2.5 h-2.5 mr-1 inline" /> Reserves Secure
                </Badge>
              ) : (
                <Badge variant="outline" className="text-[10px] py-0 border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40">
                  <AlertTriangle className="w-2.5 h-2.5 mr-1 inline" /> Below Safety Floor
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Metric 2: Monthly Burn Rate */}
        <Card className="border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 backdrop-blur shadow-sm hover:border-slate-300 dark:hover:border-slate-700 transition">
          <CardHeader className="p-4 pb-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Monthly Burn Rate
              </span>
              <div className="p-2 bg-rose-100 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400 rounded-lg">
                <TrendingDown className="w-4 h-4" />
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
              {currencySymbol}
              {metrics?.monthly_burn_rate.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
              <span>Daily Run-Rate:</span>
              <span className="font-mono text-slate-700 dark:text-slate-300">
                {currencySymbol}
                {metrics && metrics.monthly_burn_rate > 0 ? (metrics.monthly_burn_rate / 30).toLocaleString('en-US', { maximumFractionDigits: 0 }) : 0}/day
              </span>
            </div>
            <div className="mt-1.5 flex items-center text-[10px] text-slate-500">
              <span>Gross Operating Outflows</span>
            </div>
          </CardContent>
        </Card>

        {/* Metric 3: Dynamic Cash Runway */}
        <Card className="border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 backdrop-blur shadow-sm hover:border-slate-300 dark:hover:border-slate-700 transition">
          <CardHeader className="p-4 pb-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Cash Runway
              </span>
              <div className="p-2 bg-amber-100 dark:bg-amber-950/80 text-amber-600 dark:text-amber-400 rounded-lg">
                <Clock className="w-4 h-4" />
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
              {!data?.has_data ? (
                <span className="text-slate-400 font-mono">—</span>
              ) : metrics?.is_runway_infinite ? (
                <span className="text-emerald-500 flex items-center gap-1 text-xl">
                  Self-Sustaining
                </span>
              ) : (
                `${metrics?.runway_months ?? '—'} Mo`
              )}
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
              <span>Days Remaining:</span>
              <span className="font-mono text-slate-700 dark:text-slate-300">
                {!data?.has_data ? '—' : metrics?.runway_days ? `~${metrics.runway_days} days` : 'Infinite'}
              </span>
            </div>
            <div className="mt-1.5">
              {!data?.has_data ? (
                <Badge variant="outline" className="text-[10px] py-0 border-slate-300 dark:border-slate-700 text-slate-500">
                  No Data Recorded
                </Badge>
              ) : metrics && (metrics.is_runway_infinite || (metrics.runway_months && metrics.runway_months >= 12)) ? (
                <Badge variant="outline" className="text-[10px] py-0 border-emerald-300 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40">
                  Healthy (&gt;12mo)
                </Badge>
              ) : metrics && metrics.runway_months && metrics.runway_months >= 6 ? (
                <Badge variant="outline" className="text-[10px] py-0 border-amber-300 dark:border-amber-800 text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40">
                  Moderate (6-12mo)
                </Badge>
              ) : (
                <Badge variant="outline" className="text-[10px] py-0 border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40">
                  Critical (&lt;6mo)
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Metric 4: 30-Day Net Cash Flow */}
        <Card className="border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 backdrop-blur shadow-sm hover:border-slate-300 dark:hover:border-slate-700 transition">
          <CardHeader className="p-4 pb-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Net 30d Flow
              </span>
              <div
                className={`p-2 rounded-lg ${
                  (metrics?.net_cash_flow_30d ?? 0) >= 0
                    ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400'
                    : 'bg-rose-100 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400'
                }`}
              >
                {(metrics?.net_cash_flow_30d ?? 0) >= 0 ? (
                  <ArrowUpRight className="w-4 h-4" />
                ) : (
                  <ArrowDownRight className="w-4 h-4" />
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div
              className={`text-2xl font-bold font-mono ${
                (metrics?.net_cash_flow_30d ?? 0) >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {(metrics?.net_cash_flow_30d ?? 0) >= 0 ? '+' : ''}
              {currencySymbol}
              {metrics?.net_cash_flow_30d.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
              <span>Inflows / Outflows:</span>
              <span className="font-mono text-slate-700 dark:text-slate-300">
                +{currencySymbol}{metrics && metrics.total_inflows_30d > 0 ? (metrics.total_inflows_30d / 1000).toFixed(0) : 0}k / -{currencySymbol}{metrics && metrics.total_outflows_30d > 0 ? (metrics.total_outflows_30d / 1000).toFixed(0) : 0}k
              </span>
            </div>
            <div className="mt-1.5 flex items-center text-[10px] text-slate-500">
              <span>Past 30 calendar days</span>
            </div>
          </CardContent>
        </Card>

        {/* Metric 5: Working Capital & Aging Ratio */}
        <Card className="border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 backdrop-blur shadow-sm hover:border-slate-300 dark:hover:border-slate-700 transition">
          <CardHeader className="p-4 pb-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Working Capital
              </span>
              <div className="p-2 bg-indigo-100 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 rounded-lg">
                <ShieldCheck className="w-4 h-4" />
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-bold font-mono text-slate-900 dark:text-white">
                DSO {metrics?.dso_days}d
              </span>
              <span className="text-xs text-slate-400 font-mono">/ DPO {metrics?.dpo_days}d</span>
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
              <span>Pending Payables:</span>
              <span className="font-mono text-slate-700 dark:text-slate-300">
                {metrics?.pending_invoices_count} inv ({currencySymbol}{metrics && metrics.pending_invoices_amount > 0 ? (metrics.pending_invoices_amount / 1000).toFixed(1) : 0}k)
              </span>
            </div>
            <div className="mt-1.5">
              {!data?.has_data ? (
                <Badge variant="outline" className="text-[10px] py-0 border-slate-300 dark:border-slate-700 text-slate-500">
                  0 Pending Invoices
                </Badge>
              ) : metrics && metrics.overdue_invoices_count > 0 ? (
                <Badge variant="outline" className="text-[10px] py-0 border-amber-300 dark:border-amber-800 text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40">
                  {metrics.overdue_invoices_count} Overdue Inv ({currencySymbol}{(metrics.overdue_invoices_amount / 1000).toFixed(1)}k)
                </Badge>
              ) : (
                <Badge variant="outline" className="text-[10px] py-0 border-emerald-300 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40">
                  0 Overdue Invoices
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Autonomous AI CFO Anomalies & Recommendations Panel */}
      {data?.anomalies && data.anomalies.length > 0 && (
        <Card className="border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 backdrop-blur shadow-sm">
          <CardHeader className="p-4 pb-3 border-b border-slate-100 dark:border-slate-800/80">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-cyan-100 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-400 rounded-lg border border-cyan-200 dark:border-cyan-800/60">
                  <Sparkles className="w-4 h-4" />
                </div>
                <CardTitle className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  Autonomous CFO Liquidity Anomaly Guard
                </CardTitle>
                <Badge variant="outline" className="border-cyan-300 dark:border-cyan-800 text-cyan-700 dark:text-cyan-300 bg-cyan-50 dark:bg-cyan-950/40 text-[10px] py-0">
                  {data.anomalies.length} Insight{data.anomalies.length > 1 ? 's' : ''} Detected
                </Badge>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400 hidden sm:inline">
                Continuous AI Multi-Agent Liquidity Monitoring
              </span>
            </div>
          </CardHeader>
          <CardContent className="p-4 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {data.anomalies.map((anomaly: CashFlowAnomaly) => {
                const isCritical = anomaly.severity === 'critical'
                const isWarning = anomaly.severity === 'warning'
                const isSuccess = anomaly.severity === 'success'
                const isInfo = anomaly.severity === 'info'

                return (
                  <div
                    key={anomaly.id}
                    className={`p-3.5 rounded-xl border transition-all ${
                      isCritical
                        ? 'bg-rose-50/70 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/50'
                        : isWarning
                        ? 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/50'
                        : isSuccess
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/50'
                        : isInfo
                        ? 'bg-cyan-50/70 dark:bg-cyan-950/20 border-cyan-200 dark:border-cyan-900/50'
                        : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {isCritical ? (
                          <AlertCircle className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0" />
                        ) : isWarning ? (
                          <AlertTriangle className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />
                        ) : isSuccess ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 dark:text-emerald-400 shrink-0" />
                        ) : (
                          <Info className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
                        )}
                        <span className="font-semibold text-xs text-slate-900 dark:text-slate-100">
                          {anomaly.title}
                        </span>
                      </div>
                      <Badge
                        variant="outline"
                        className={`text-[10px] uppercase font-mono px-1.5 py-0 ${
                          isCritical
                            ? 'border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40'
                            : isWarning
                            ? 'border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40'
                            : isSuccess
                            ? 'border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40'
                            : 'border-cyan-300 dark:border-cyan-800 text-cyan-700 dark:text-cyan-300 bg-cyan-50 dark:bg-cyan-950/40'
                        }`}
                      >
                        {anomaly.severity}
                      </Badge>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                      {anomaly.description}
                    </p>

                    {/* Recommendation Box */}
                    <div className="mt-2.5 p-2 bg-slate-100/90 dark:bg-slate-900/80 rounded-lg border border-slate-200 dark:border-slate-800 flex items-start gap-2 text-[11px]">
                      <Sparkles className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <span className="font-semibold text-cyan-700 dark:text-cyan-300">CFO Action: </span>
                        <span className="text-slate-700 dark:text-slate-300">{anomaly.recommended_action}</span>
                      </div>
                    </div>

                    {/* Action Shortcut */}
                    <div className="mt-2.5 flex items-center justify-end">
                      {anomaly.action_type === 'reconciliation_trigger' && (
                        <Link to="/reconciliation">
                          <Button size="sm" variant="ghost" className="h-7 text-xs text-cyan-600 dark:text-cyan-400 hover:text-cyan-700 dark:hover:text-cyan-300 gap-1 p-0 px-2 font-medium">
                            Run Reconciler <ArrowRight className="w-3 h-3" />
                          </Button>
                        </Link>
                      )}
                      {anomaly.action_type === 'vendor_terms' && (
                        <Link to="/invoices">
                          <Button size="sm" variant="ghost" className="h-7 text-xs text-amber-600 dark:text-amber-400 hover:text-amber-700 dark:hover:text-amber-300 gap-1 p-0 px-2 font-medium">
                            Manage Invoices <ArrowRight className="w-3 h-3" />
                          </Button>
                        </Link>
                      )}
                      {anomaly.action_type === 'liquidity_defense' && (
                        <Link to="/alerts">
                          <Button size="sm" variant="ghost" className="h-7 text-xs text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 gap-1 p-0 px-2 font-medium">
                            Review Alerts <ArrowRight className="w-3 h-3" />
                          </Button>
                        </Link>
                      )}
                      {anomaly.action_type === 'upload_trigger' && (
                        <div className="flex items-center gap-1">
                          <Link to="/ledger">
                            <Button size="sm" variant="ghost" className="h-7 text-xs text-cyan-600 dark:text-cyan-400 hover:text-cyan-700 dark:hover:text-cyan-300 gap-1 p-0 px-2 font-medium">
                              Bank Ledger <ArrowRight className="w-3 h-3" />
                            </Button>
                          </Link>
                          <Link to="/invoices">
                            <Button size="sm" variant="ghost" className="h-7 text-xs text-cyan-600 dark:text-cyan-400 hover:text-cyan-700 dark:hover:text-cyan-300 gap-1 p-0 px-2 font-medium">
                              Invoices <ArrowRight className="w-3 h-3" />
                            </Button>
                          </Link>
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Main Predictive Cash Balance Trajectory Chart */}
      <Card className="border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 backdrop-blur shadow-sm">
        <CardHeader className="p-5 pb-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-cyan-500" />
                Predictive Cash Balance Trajectory ({forecastDays} Days)
              </CardTitle>
              <CardDescription className="text-xs text-slate-500 mt-0.5">
                Multi-scenario daily liquid reserve projections incorporating scheduled payables, receivables, and operational burn.
              </CardDescription>
            </div>

            {/* Scenario Selector */}
            <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg text-xs">
              <span className="text-slate-500 px-1 font-medium hidden sm:inline">Scenario:</span>
              <button
                onClick={() => setActiveScenario('base')}
                className={`px-2.5 py-1 rounded font-medium transition ${
                  activeScenario === 'base'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Base Case
              </button>
              <button
                onClick={() => setActiveScenario('conservative')}
                className={`px-2.5 py-1 rounded font-medium transition ${
                  activeScenario === 'conservative'
                    ? 'bg-rose-500 text-white shadow-xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Conservative (-15%)
              </button>
              <button
                onClick={() => setActiveScenario('optimistic')}
                className={`px-2.5 py-1 rounded font-medium transition ${
                  activeScenario === 'optimistic'
                    ? 'bg-emerald-600 text-white shadow-xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Optimistic (+10%)
              </button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-5 pt-3">
          {!data?.has_data || data?.forecast.every((f) => f.projected_balance === 0) ? (
            <div className="h-80 w-full flex flex-col items-center justify-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50/50 dark:bg-slate-900/30 text-center p-6 space-y-2">
              <TrendingUp className="h-10 w-10 text-slate-400" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                No Predictive Balance Data Available
              </p>
              <p className="text-xs text-slate-500 max-w-md">
                No bank deposits or scheduled invoice disbursements were detected. Once you record transactions, AI will map multi-scenario liquidity paths here.
              </p>
              <div className="flex items-center gap-2 pt-2">
                <Link to="/ledger">
                  <Button size="sm" variant="outline" className="text-xs h-7">Upload Statements</Button>
                </Link>
                <Link to="/invoices">
                  <Button size="sm" className="bg-cyan-600 hover:bg-cyan-700 text-white text-xs h-7 font-semibold">Create Invoice</Button>
                </Link>
              </div>
            </div>
          ) : (
            <div className="h-80 w-full">
              <ChartContainer config={forecastChartConfig} className="h-full w-full aspect-auto">
                <AreaChart data={data?.forecast || []} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorBalance" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="colorConservative" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#f43f5e" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="colorOptimistic" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.3} />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(v) => {
                      try {
                        const d = new Date(v)
                        return `${d.getMonth() + 1}/${d.getDate()}`
                      } catch {
                        return v
                      }
                    }}
                    stroke="#64748b"
                    fontSize={11}
                  />
                  <YAxis
                    stroke="#64748b"
                    fontSize={11}
                    tickFormatter={(val) => `$${(val / 1000).toFixed(0)}k`}
                  />
                  <ChartTooltip
                    content={<CustomForecastTooltip currency={currencySymbol} />}
                  />
                  {metrics && (
                    <ReferenceLine
                      y={metrics.safety_reserve_threshold}
                      stroke="#f43f5e"
                      strokeDasharray="4 4"
                      label={{
                        value: `Safety Floor ($${(metrics.safety_reserve_threshold / 1000).toFixed(0)}k)`,
                        fill: '#f43f5e',
                        fontSize: 10,
                        position: 'insideBottomRight',
                      }}
                    />
                  )}

                  {activeScenario === 'base' && (
                    <Area
                      type="monotone"
                      dataKey="projected_balance"
                      name="projected_balance"
                      stroke="#06b6d4"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#colorBalance)"
                    />
                  )}
                  {activeScenario === 'conservative' && (
                    <Area
                      type="monotone"
                      dataKey="conservative_balance"
                      name="conservative_balance"
                      stroke="#f43f5e"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#colorConservative)"
                    />
                  )}
                  {activeScenario === 'optimistic' && (
                    <Area
                      type="monotone"
                      dataKey="optimistic_balance"
                      name="optimistic_balance"
                      stroke="#10b981"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#colorOptimistic)"
                    />
                  )}
                </AreaChart>
              </ChartContainer>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-cyan-400" />
                Base Projection
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-rose-500" />
                Safety Reserve Line
              </span>
            </div>
            <span>
              Updated from active ledger & vendor invoice obligations
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Two Column Grid: Inflows vs Outflows Bar Chart & AR/AP Aging Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Weekly Inflows vs Outflows Bar Chart */}
        <Card className="border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 backdrop-blur shadow-sm">
          <CardHeader className="p-5 pb-2">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Layers className="w-4 h-4 text-indigo-500" />
                  Weekly Cash Movements (Inflow vs. Outflow)
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  Weekly aggregated customer receipts vs. vendor disbursement schedules.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-5 pt-3">
            {data?.has_data === false || weeklyMovements.every((w) => w.inflow === 0 && w.outflow === 0) ? (
              <div className="h-64 flex flex-col items-center justify-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg p-6 text-center">
                <Layers className="h-8 w-8 text-slate-400 mb-2 opacity-50" />
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  No Weekly Cash Movements Recorded
                </p>
                <p className="text-[11px] text-slate-400 mt-1 max-w-xs">
                  Weekly receipts and disbursements will automatically populate once bank deposits or vendor invoices occur.
                </p>
              </div>
            ) : (
              <div className="h-64 w-full">
                <ChartContainer config={weeklyChartConfig} className="h-full w-full aspect-auto">
                  <BarChart data={weeklyMovements}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                    <XAxis dataKey="name" stroke="#64748b" fontSize={11} />
                    <YAxis stroke="#64748b" fontSize={11} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                    <ChartTooltip
                      content={
                        <ChartTooltipContent
                          formatter={(value, name) => (
                            <div className="flex items-center justify-between gap-3 min-w-[140px]">
                              <span className="text-muted-foreground">
                                {weeklyChartConfig[name as keyof typeof weeklyChartConfig]?.label || name}:
                              </span>
                              <span className="font-mono font-medium text-foreground">
                                {currencySymbol}{typeof value === 'number' ? value.toLocaleString() : value}
                              </span>
                            </div>
                          )}
                        />
                      }
                    />
                    <ChartLegend content={<ChartLegendContent />} />
                    <Bar dataKey="inflow" name="inflow" fill="#10b981" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="outflow" name="outflow" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ChartContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* AR vs. AP Aging Distribution */}
        <Card className="border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 backdrop-blur shadow-sm">
          <CardHeader className="p-5 pb-2">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-500" />
                  Working Capital Aging (AP vs. AR)
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  Accounts Payable liabilities vs. expected Accounts Receivable realization.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-5 pt-3 space-y-4">
            {data?.has_data === false || (!data?.ap_aging.some((b) => b.amount > 0) && !data?.ar_aging.some((b) => b.amount > 0)) ? (
              <div className="py-12 flex flex-col items-center justify-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg p-6 text-center">
                <Clock className="h-8 w-8 text-slate-400 mb-2 opacity-50" />
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  No Aging Liabilities or Receivables
                </p>
                <p className="text-[11px] text-slate-400 mt-1 max-w-xs">
                  There are no open accounts payable or receivable obligations in the selected period.
                </p>
              </div>
            ) : (
              <>
                {/* Accounts Payable (AP) Aging */}
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200 mb-2">
                    <span className="flex items-center gap-1.5">
                      <ShieldAlert className="w-3.5 h-3.5 text-rose-500" /> Accounts Payable (AP) Obligations
                    </span>
                    <span className="font-mono text-slate-500">
                      Total: {currencySymbol}{metrics ? (metrics.pending_invoices_amount).toLocaleString('en-US', { maximumFractionDigits: 0 }) : 0}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {data?.ap_aging.map((bucket) => (
                      <div key={bucket.bucket} className="space-y-1 text-xs">
                        <div className="flex justify-between text-[11px] text-slate-600 dark:text-slate-400">
                          <span>{bucket.bucket} ({bucket.count} invoices)</span>
                          <span className="font-mono font-medium text-slate-900 dark:text-white">
                            {currencySymbol}{bucket.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} ({bucket.percentage}%)
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              bucket.bucket === 'Current (0-30d)'
                                ? 'bg-emerald-500'
                                : bucket.bucket === '1-30d Overdue'
                                ? 'bg-amber-500'
                                : 'bg-rose-500'
                            }`}
                            style={{ width: `${Math.min(100, Math.max(2, bucket.percentage))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Accounts Receivable (AR) Realization */}
                <div className="border-t border-slate-200 dark:border-slate-800 pt-3">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200 mb-2">
                    <span className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> Accounts Receivable (AR) Inflows
                    </span>
                    <span className="font-mono text-emerald-500">
                      DSO: {metrics?.dso_days} days avg
                    </span>
                  </div>
                  <div className="space-y-2">
                    {data?.ar_aging.slice(0, 3).map((bucket) => (
                      <div key={bucket.bucket} className="space-y-1 text-xs">
                        <div className="flex justify-between text-[11px] text-slate-600 dark:text-slate-400">
                          <span>{bucket.bucket}</span>
                          <span className="font-mono font-medium text-slate-900 dark:text-white">
                            {currencySymbol}{bucket.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} ({bucket.percentage}%)
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full bg-cyan-500"
                            style={{ width: `${Math.min(100, Math.max(2, bucket.percentage))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Daily Liquidity Schedule Table */}
      <Card className="border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 backdrop-blur shadow-sm">
        <CardHeader className="p-5 pb-3 border-b border-slate-200 dark:border-slate-800 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-sm font-bold text-slate-900 dark:text-white">
              Daily Projected Liquidity Ledger
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              Detailed chronological liquidity roadmap for upcoming business milestones.
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">
              Page {data?.has_data === false ? 0 : tablePage} of {data?.has_data === false ? 0 : totalPages}
            </span>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs px-2"
                onClick={() => setTablePage((p) => Math.max(1, p - 1))}
                disabled={tablePage === 1 || data?.has_data === false}
              >
                Prev
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs px-2"
                onClick={() => setTablePage((p) => Math.min(totalPages, p + 1))}
                disabled={tablePage >= totalPages || data?.has_data === false}
              >
                Next
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="border-slate-200 dark:border-slate-800">
                <TableHead className="w-24 text-xs font-semibold">Day</TableHead>
                <TableHead className="text-xs font-semibold">Date</TableHead>
                <TableHead className="text-xs font-semibold text-right">Projected Inflow</TableHead>
                <TableHead className="text-xs font-semibold text-right">Projected Outflow</TableHead>
                <TableHead className="text-xs font-semibold text-right">Net Flow</TableHead>
                <TableHead className="text-xs font-semibold text-right">Closing Balance</TableHead>
                <TableHead className="text-xs font-semibold text-right">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.has_data === false || paginatedForecast.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-32 text-center text-xs text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2 py-6">
                      <Calendar className="h-7 w-7 text-slate-400/50" />
                      <span className="font-semibold text-slate-600 dark:text-slate-300">
                        No Projected Cash Flow Records
                      </span>
                      <span className="text-[11px] text-slate-400 max-w-sm">
                        No transactions or invoice schedules recorded. Future liquidity schedules will be generated once bank statements or invoices are ingested.
                      </span>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                paginatedForecast.map((row) => (
                <TableRow key={row.date} className="border-slate-200 dark:border-slate-800/80">
                  <TableCell className="font-mono text-xs text-slate-500">
                    +{row.day_offset}d
                  </TableCell>
                  <TableCell className="font-medium text-xs text-slate-800 dark:text-slate-200">
                    {row.date}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs text-emerald-600 dark:text-emerald-400">
                    {row.projected_inflows > 0
                      ? `+${currencySymbol}${row.projected_inflows.toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                      : '—'}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs text-rose-600 dark:text-rose-400">
                    {row.projected_outflows > 0
                      ? `-${currencySymbol}${row.projected_outflows.toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                      : '—'}
                  </TableCell>
                  <TableCell
                    className={`text-right font-mono text-xs font-medium ${
                      row.net_cash_flow >= 0 ? 'text-emerald-500' : 'text-rose-500'
                    }`}
                  >
                    {row.net_cash_flow >= 0 ? '+' : ''}
                    {currencySymbol}{row.net_cash_flow.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs font-bold text-slate-900 dark:text-white">
                    {currencySymbol}{row.projected_balance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </TableCell>
                  <TableCell className="text-right">
                    {metrics && row.projected_balance >= metrics.safety_reserve_threshold ? (
                      <Badge variant="outline" className="text-[10px] py-0 border-emerald-400 text-emerald-600 dark:text-emerald-400">
                        Safe
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-[10px] py-0 border-rose-400 text-rose-600 dark:text-rose-400">
                        Deficit Risk
                      </Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
