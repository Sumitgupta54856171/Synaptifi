import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts'
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  type ChartConfig,
} from '@/components/ui/chart'
import { PieChart as PieChartIcon, BarChart3 } from 'lucide-react'
import type { AISearchInvoiceItem } from '../../types'

const statusPieChartConfig = {
  'Approved & Paid': { label: 'Approved & Paid', color: '#10b981' },
  'Pending Approval': { label: 'Pending Approval', color: '#f59e0b' },
  'Fire / Exceptions': { label: 'Exceptions', color: '#ef4444' },
  'Rejected': { label: 'Rejected', color: '#64748b' },
} satisfies ChartConfig

const amountBarChartConfig = {
  amount: { label: 'Amount ($)', color: '#3b82f6' },
} satisfies ChartConfig

interface SearchChartsTabProps {
  invoices: AISearchInvoiceItem[]
  totalInvoices: number
  totalAmount: number
  statusPieData: Array<{ name: string; count: number; color: string }>
  amountBarData: Array<{
    name: string
    amount: number
    vendor: string
    status: string
    dueDate: string
    fill: string
  }>
}

export function SearchChartsTab({
  invoices,
  totalInvoices,
  totalAmount,
  statusPieData,
  amountBarData,
}: SearchChartsTabProps) {
  if (!invoices || invoices.length === 0) return null

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val)

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Chart 1: Status Distribution (Donut Chart) */}
      <Card className="border-border/60 shadow-xs">
        <CardHeader className="py-3 px-5 border-b border-border/40">
          <CardTitle className="text-sm font-semibold flex items-center justify-between">
            <span className="flex items-center gap-2">
              <PieChartIcon className="h-4 w-4 text-purple-600" />
              Approval &amp; Reconciliation Status
            </span>
            <span className="text-xs font-normal text-muted-foreground font-mono">
              {totalInvoices} Invoices
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4">
          <div className="h-64 w-full">
            <ChartContainer config={statusPieChartConfig} className="h-full w-full aspect-auto">
              <PieChart>
                <Pie
                  data={statusPieData}
                  dataKey="count"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={85}
                  paddingAngle={4}
                >
                  {statusPieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      nameKey="name"
                      formatter={(value, name) => (
                        <div className="flex items-center gap-1.5 font-medium">
                          <span>{name}:</span>
                          <span className="font-mono">
                            {value} invoice(s) ({((Number(value) / totalInvoices) * 100).toFixed(1)}%)
                          </span>
                        </div>
                      )}
                    />
                  }
                />
                <ChartLegend content={<ChartLegendContent nameKey="name" />} />
              </PieChart>
            </ChartContainer>
          </div>
        </CardContent>
      </Card>

      {/* Chart 2: Invoice-wise Amount Distribution (Bar Chart) */}
      <Card className="border-border/60 shadow-xs">
        <CardHeader className="py-3 px-5 border-b border-border/40">
          <CardTitle className="text-sm font-semibold flex items-center justify-between">
            <span className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-blue-600" />
              Invoice-wise Payment Breakdown ($)
            </span>
            <span className="text-xs font-normal text-muted-foreground font-mono">
              Total: {formatCurrency(totalAmount)}
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4">
          <div className="h-64 w-full">
            <ChartContainer config={amountBarChartConfig} className="h-full w-full aspect-auto">
              <BarChart data={amountBarData} margin={{ top: 10, right: 10, left: 10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} tickLine={false} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(val) => `$${val}`} width={60} />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      formatter={(value, _name, item) => (
                        <div className="flex flex-col gap-0.5">
                          <span className="font-mono font-bold text-foreground">
                            {formatCurrency(Number(value))}
                          </span>
                          <span className="text-[10px] text-muted-foreground">
                            {item?.payload?.name} ({item?.payload?.vendor}) &bull;{' '}
                            {item?.payload?.status?.toUpperCase()}
                          </span>
                        </div>
                      )}
                    />
                  }
                />
                <Bar dataKey="amount" radius={[6, 6, 0, 0]}>
                  {amountBarData.map((entry, index) => (
                    <Cell key={`bar-${index}`} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ChartContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
