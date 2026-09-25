import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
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
import type { CashFlowForecastPoint, CashBufferConfig } from '../../types'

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
          <Badge
            variant="outline"
            className="text-[10px] py-0 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400"
          >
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
                dataPoint.net_cash_flow >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {dataPoint.net_cash_flow >= 0 ? '+' : ''}
              {currency} {dataPoint.net_cash_flow.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </span>
          </div>
          <div className="text-[10px] text-slate-500 pt-1 border-t border-slate-100 dark:border-slate-800 flex flex-col gap-0.5">
            <div className="flex justify-between">
              <span>Conservative:</span>
              <span className="font-mono text-amber-500">
                {currency}{' '}
                {dataPoint.conservative_balance.toLocaleString('en-US', { maximumFractionDigits: 0 })}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Stress:</span>
              <span className="font-mono text-rose-400">
                {currency}{' '}
                {(dataPoint.stress_balance || 0).toLocaleString('en-US', { maximumFractionDigits: 0 })}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Optimistic:</span>
              <span className="font-mono text-emerald-500">
                {currency}{' '}
                {dataPoint.optimistic_balance.toLocaleString('en-US', { maximumFractionDigits: 0 })}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

interface ForecastVisualsTabProps {
  forecast: CashFlowForecastPoint[]
  weeklyMovements: Array<{ name: string; inflow: number; outflow: number; net: number }>
  forecastMode?: string
  forecastDays?: number
  currency: string
  cashBufferConfig?: CashBufferConfig
  onSelectPoint: (point: CashFlowForecastPoint) => void
}

export function ForecastVisualsTab({
  forecast,
  weeklyMovements,
  forecastMode,
  forecastDays = 30,
  currency,
  cashBufferConfig,
  onSelectPoint,
}: ForecastVisualsTabProps) {
  const formatCurrency = (val: number | null | undefined) => {
    if (val === null || val === undefined) return '—'
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency === 'INR' ? 'INR' : 'USD',
      minimumFractionDigits: 2,
    }).format(val)
  }

  return (
    <div className="space-y-6">
      {/* Main Area Chart Card */}
      <Card className="shadow-xs">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-2 gap-2">
          <div>
            <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
              Multi-Horizon Cash Position Forecast
              <Badge
                variant="outline"
                className="font-mono text-xs border-cyan-500/30 text-cyan-600 dark:text-cyan-400"
              >
                {forecastMode === '13w' ? '13 Weeks' : `${forecastDays} Days`}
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
              data={forecast}
              margin={{ top: 10, right: 10, left: 10, bottom: 0 }}
              onClick={(e: any) => {
                if (e?.activePayload?.[0]?.payload) {
                  onSelectPoint(e.activePayload[0].payload)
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
              {cashBufferConfig?.calculated_buffer_amount ? (
                <ReferenceLine
                  y={cashBufferConfig.calculated_buffer_amount}
                  stroke="#f43f5e"
                  strokeDasharray="4 4"
                  label={{
                    value: `Buffer: ${formatCurrency(cashBufferConfig.calculated_buffer_amount)}`,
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
            <span className="font-mono text-cyan-600 dark:text-cyan-400">
              Horizon: {forecast.length ? forecast.length - 1 : 0} days
            </span>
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
              <YAxis
                tickLine={false}
                axisLine={false}
                stroke="#888888"
                fontSize={11}
                tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
              />
              <Bar dataKey="inflow" fill="#10b981" radius={[4, 4, 0, 0]} name="Projected Inflows" />
              <Bar dataKey="outflow" fill="#f43f5e" radius={[4, 4, 0, 0]} name="Projected Outflows" />
            </BarChart>
          </ChartContainer>
        </CardContent>
      </Card>
    </div>
  )
}
