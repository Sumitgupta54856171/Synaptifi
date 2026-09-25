import React from 'react'
import { Link } from 'react-router-dom'
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts'
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import { Activity, FileText } from 'lucide-react'

const monthlyChartConfig = {
  total: {
    label: 'Invoiced',
    color: '#4f46e5',
  },
  reconciled: {
    label: 'Reconciled',
    color: '#10b981',
  },
} satisfies ChartConfig

interface DashboardVolumeChartProps {
  data: Array<{
    month: string
    total: number
    reconciled: number
    pending: number
  }>
}

export const DashboardVolumeChart: React.FC<DashboardVolumeChartProps> = ({ data }) => {
  return (
    <Card className="lg:col-span-2 shadow-xs border-border/80 bg-card text-card-foreground">
      <CardHeader className="pb-2">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
          <div>
            <CardTitle className="text-sm font-bold flex items-center gap-2">
              <Activity className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              Financial Volume & Reconciliation Trajectory
            </CardTitle>
            <CardDescription className="text-xs">
              Monthly invoiced liabilities vs reconciled bank payments
            </CardDescription>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-muted-foreground font-medium pt-1 sm:pt-0">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-indigo-600" /> Invoiced Volume
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" /> Reconciled
            </span>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-4">
        {data.length === 0 ? (
          <div className="h-[280px] w-full flex flex-col items-center justify-center text-center p-6 border border-dashed border-border/60 rounded-xl bg-muted/10">
            <div className="p-3 rounded-full bg-muted text-muted-foreground mb-3">
              <Activity className="h-6 w-6" />
            </div>
            <h4 className="text-sm font-semibold text-foreground mb-1">No Financial Data Available</h4>
            <p className="text-xs text-muted-foreground max-w-sm mb-4">
              No invoice or payment volume recorded yet. Create or import your first invoice to view monthly volume and reconciliation trajectories.
            </p>
            <Link to="/invoices">
              <Button size="sm" variant="outline" className="text-xs h-8 gap-1.5 border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-300">
                <FileText className="h-3.5 w-3.5" />
                <span>Create Invoice</span>
              </Button>
            </Link>
          </div>
        ) : (
          <div className="h-[280px] w-full">
            <ChartContainer config={monthlyChartConfig} className="h-full w-full aspect-auto">
              <AreaChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="colorReconciled" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" className="text-border/40" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} stroke="currentColor" className="text-muted-foreground" />
                <YAxis
                  tick={{ fontSize: 11 }}
                  stroke="currentColor"
                  className="text-muted-foreground"
                  tickFormatter={(val) => `$${val >= 1000 ? `${(val / 1000).toFixed(0)}k` : val}`}
                />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      formatter={(value, name) => (
                        <div className="flex min-w-[120px] items-center justify-between gap-2">
                          <span className="text-muted-foreground">
                            {monthlyChartConfig[name as keyof typeof monthlyChartConfig]?.label || name}:
                          </span>
                          <span className="font-mono font-medium">${Number(value || 0).toLocaleString()}</span>
                        </div>
                      )}
                    />
                  }
                />
                <Area
                  type="monotone"
                  dataKey="total"
                  name="total"
                  stroke="#4f46e5"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorTotal)"
                />
                <Area
                  type="monotone"
                  dataKey="reconciled"
                  name="reconciled"
                  stroke="#10b981"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorReconciled)"
                />
              </AreaChart>
            </ChartContainer>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
