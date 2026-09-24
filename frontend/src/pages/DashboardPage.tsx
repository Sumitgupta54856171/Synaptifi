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
  PieChart,
  Pie,
  Cell,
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
import {
  CheckCircle2,
  AlertTriangle,
  FileText,
  Clock,
  TrendingUp,
  RefreshCw,
  Bot,
  ExternalLink,
  ArrowRight,
  Building2,
  DollarSign,
  Layers,
  ShieldCheck,
  Activity,
  ArrowUpRight,
  Database,
  Mail,
} from 'lucide-react'
import {
  fetchStats,
  fetchExceptions,
  fetchInvoices,
  fetchEmailStatus,
} from '../services/api'
import type { DashboardStats, Invoice, EmailConfigStatus } from '../types'

const STATUS_COLORS: Record<string, string> = {
  paid: '#10b981',      // Emerald 500
  pending: '#f59e0b',   // Amber 500
  exception_human_review: '#f43f5e', // Rose 500
  rejected: '#64748b',  // Slate 500
}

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

const statusPieConfig = {
  paid: {
    label: 'Paid',
    color: STATUS_COLORS.paid,
  },
  pending: {
    label: 'Pending',
    color: STATUS_COLORS.pending,
  },
  exception_human_review: {
    label: 'Review Needed',
    color: STATUS_COLORS.exception_human_review,
  },
  rejected: {
    label: 'Rejected',
    color: STATUS_COLORS.rejected,
  },
} satisfies ChartConfig

export function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [exceptions, setExceptions] = useState<Invoice[]>([])
  const [emailConfig, setEmailConfig] = useState<EmailConfigStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [selectedStatus, setSelectedStatus] = useState<string | null>(null)

  const loadDashboardData = useCallback(async () => {
    setLoading(true)
    try {
      const [statsData, invoicesData, exceptionsData, emailData] = await Promise.all([
        fetchStats(),
        fetchInvoices(undefined, 5000),
        fetchExceptions(),
        fetchEmailStatus().catch(() => null),
      ])
      setStats(statsData)
      setInvoices(invoicesData)
      setExceptions(exceptionsData)
      if (emailData) setEmailConfig(emailData)
    } catch (err: unknown) {
      console.error('Failed to load dashboard metrics:', err)
      const errMsg = err instanceof Error ? err.message : 'Failed to fetch executive data'
      toast.error('Dashboard Sync Error', {
        description: errMsg,
      })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadDashboardData()
  }, [loadDashboardData])

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(val)
  }

  const formatCurrencyDetailed = (val: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
    }).format(val)
  }

  // Direct metrics derived from authoritative stats API with active invoices fallback
  const totalInvoices = stats?.total_invoices ?? (invoices?.length || 0)
  const totalInvoiceAmount = stats?.total_invoice_amount ?? (invoices ? invoices.reduce((sum, inv) => sum + (inv.amount || 0), 0) : 0)
  const paidInvoices = stats?.paid_count ?? (invoices ? invoices.filter((i) => i.status === 'paid').length : 0)
  const pendingInvoices = stats?.pending_count ?? (invoices ? invoices.filter((i) => i.status === 'pending').length : 0)
  const rejectedInvoices = stats?.rejected_count ?? (invoices ? invoices.filter((i) => i.status === 'rejected').length : 0)
  // Exception invoices: direct from stats or total count minus paid invoices (and pending/rejected)
  const exceptionInvoices = stats?.exception_count ?? Math.max(0, totalInvoices - paidInvoices - pendingInvoices - rejectedInvoices)
  // Reconciled percentage
  const reconciliationRate = stats?.reconciliation_rate_percent ?? (totalInvoices > 0 ? (paidInvoices / totalInvoices) * 100 : 0)

  // Aggregate monthly invoice data for the timeline trend chart (clean empty state for new users)
  const monthlyChartData = useMemo(() => {
    if (!invoices || invoices.length === 0) {
      return []
    }

    const monthMap: Record<string, { total: number; reconciled: number; pending: number }> = {}

    invoices.forEach((inv) => {
      let monthLabel = 'Recent'
      if (inv.due_date) {
        try {
          const d = new Date(inv.due_date)
          if (!isNaN(d.getTime())) {
            monthLabel = d.toLocaleString('en-US', { month: 'short', year: 'numeric' })
          }
        } catch {
          // fallback
        }
      }

      if (!monthMap[monthLabel]) {
        monthMap[monthLabel] = { total: 0, reconciled: 0, pending: 0 }
      }

      monthMap[monthLabel].total += inv.amount
      if (inv.status === 'paid') {
        monthMap[monthLabel].reconciled += inv.amount
      } else {
        monthMap[monthLabel].pending += inv.amount
      }
    })

    const chartItems = Object.entries(monthMap).map(([month, data]) => ({
      month,
      total: Math.round(data.total),
      reconciled: Math.round(data.reconciled),
      pending: Math.round(data.pending),
    }))

    return chartItems.length > 0 ? chartItems.slice(-6) : []
  }, [invoices])

  // Donut chart status breakdown data with correct keys and 'Paid' label matching legend
  const statusPieData = useMemo(() => {
    return [
      { key: 'paid', name: 'Paid', value: paidInvoices, color: STATUS_COLORS.paid },
      { key: 'pending', name: 'Pending', value: pendingInvoices, color: STATUS_COLORS.pending },
      { key: 'exception_human_review', name: 'Exceptions', value: exceptionInvoices, color: STATUS_COLORS.exception_human_review },
      { key: 'rejected', name: 'Rejected', value: rejectedInvoices, color: STATUS_COLORS.rejected },
    ].filter((item) => item.value > 0)
  }, [paidInvoices, pendingInvoices, exceptionInvoices, rejectedInvoices])

  // Top 5 Vendors by Volume
  const topVendorsData = useMemo(() => {
    if (!invoices || invoices.length === 0) return []

    const vendorMap: Record<string, { amount: number; count: number }> = {}
    invoices.forEach((inv) => {
      const v = inv.vendor_name || 'Unknown'
      if (!vendorMap[v]) {
        vendorMap[v] = { amount: 0, count: 0 }
      }
      vendorMap[v].amount += inv.amount
      vendorMap[v].count += 1
    })

    return Object.entries(vendorMap)
      .map(([name, data]) => ({
        name: name.length > 18 ? name.substring(0, 16) + '...' : name,
        fullName: name,
        amount: Math.round(data.amount),
        count: data.count,
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5)
  }, [invoices])

  // Recent 6 Audit / Invoice activities
  const recentActivities = useMemo(() => {
    if (!invoices || invoices.length === 0) return []
    return [...invoices]
      .sort((a, b) => b.id - a.id)
      .slice(0, 6)
  }, [invoices])

  return (
    <div className="workspace-page space-y-6">
      {/* 1. Executive CFO Header & Quick Controls */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-2 border-b border-border/60">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground">
              Executive Financial Command Center
            </h1>
            <Badge variant="outline" className="text-[10px] font-medium border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live Telemetry
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Autonomous multi-way reconciliation, cash flow velocity, and audit compliance monitoring.
          </p>
        </div>

        {/* Executive Action Shortcuts */}
        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
          <Button
            variant="outline"
            size="sm"
            onClick={loadDashboardData}
            disabled={loading}
            className="border-border text-foreground hover:bg-muted text-xs h-9 px-3 gap-1.5"
            title="Refresh analytics telemetry"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </Button>

          <Link to="/cash-flow">
            <Button
              variant="outline"
              size="sm"
              className="border-border text-foreground hover:bg-muted text-xs h-9 px-3 gap-1.5"
            >
              <TrendingUp className="h-3.5 w-3.5 text-cyan-500" />
              <span>Cash Flow</span>
            </Button>
          </Link>

          <Link to="/invoices">
            <Button
              variant="outline"
              size="sm"
              className="border-border text-foreground hover:bg-muted text-xs h-9 px-3 gap-1.5"
            >
              <FileText className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Invoices</span>
            </Button>
          </Link>

          <Link to="/reconciliation">
            <Button
              size="sm"
              className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs h-9 px-3.5 gap-2 shadow-sm shadow-indigo-600/25"
            >
              <Bot className="h-4 w-4" />
              <span>AI Reconciliation</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>
      </div>

      {/* 2. Executive KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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

      {/* 3. Primary Charts & Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chart A: Monthly Financial Reconciliation Velocity (2 cols on large screen) */}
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
            {monthlyChartData.length === 0 ? (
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
                  <AreaChart data={monthlyChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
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

        {/* Chart B: Portfolio Status Breakdown (Donut Chart) */}
        <Card className="shadow-xs border-border/80 bg-card text-card-foreground flex flex-col">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                Invoice Status Distribution
              </CardTitle>
              {selectedStatus && (
                <button
                  type="button"
                  onClick={() => setSelectedStatus(null)}
                  className="text-[11px] text-muted-foreground hover:text-foreground font-medium underline"
                >
                  Reset
                </button>
              )}
            </div>
            <CardDescription className="text-xs">
              Autonomous matching & settlement health
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-2 flex-1 flex flex-col justify-between">
            {totalInvoices === 0 || statusPieData.length === 0 ? (
              <div className="h-[200px] w-full flex flex-col items-center justify-center">
                <div className="h-32 w-32 rounded-full border-4 border-dashed border-border/60 flex flex-col items-center justify-center text-center p-2 bg-muted/10">
                  <span className="text-2xl font-extrabold text-muted-foreground">0</span>
                  <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">No Data</span>
                </div>
                <p className="text-xs text-muted-foreground mt-3">No invoices recorded yet</p>
              </div>
            ) : (
              <div className="h-[200px] w-full relative flex items-center justify-center">
                <ChartContainer config={statusPieConfig} className="h-full w-full aspect-auto">
                  <PieChart>
                    <Pie
                      data={statusPieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={80}
                      paddingAngle={4}
                      dataKey="value"
                      nameKey="name"
                      onClick={(entry: any) => {
                        const clickedKey = entry?.key || entry?.payload?.key
                        if (clickedKey) {
                          setSelectedStatus((prev) => (prev === clickedKey ? null : clickedKey))
                        }
                      }}
                      className="cursor-pointer"
                    >
                      {statusPieData.map((entry) => (
                        <Cell
                          key={`cell-${entry.key}`}
                          fill={entry.color}
                          stroke={selectedStatus === entry.key ? 'var(--foreground)' : 'transparent'}
                          strokeWidth={selectedStatus === entry.key ? 2.5 : 0}
                          className="cursor-pointer transition-all hover:opacity-85"
                        />
                      ))}
                    </Pie>
                    <ChartTooltip
                      content={
                        <ChartTooltipContent
                          formatter={(value, name) => (
                            <div className="flex items-center gap-1.5 font-medium">
                              <span>{name}:</span>
                              <span className="font-mono">{value} invoice(s)</span>
                            </div>
                          )}
                        />
                      }
                    />
                  </PieChart>
                </ChartContainer>
                {/* Center of Circle Display: Interactive with clicked slice status count & label */}
                <div
                  className="absolute inset-0 flex flex-col items-center justify-center cursor-pointer select-none"
                  onClick={() => setSelectedStatus(null)}
                  title={selectedStatus ? 'Click to show total invoices' : 'Click slice or legend to view count'}
                >
                  {selectedStatus === 'paid' ? (
                    <>
                      <span className="text-2xl sm:text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
                        {paidInvoices}
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                        Paid
                      </span>
                      <span className="text-[8px] text-muted-foreground mt-0.5">Click to Reset</span>
                    </>
                  ) : selectedStatus === 'pending' ? (
                    <>
                      <span className="text-2xl sm:text-3xl font-extrabold text-amber-600 dark:text-amber-400">
                        {pendingInvoices}
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                        Pending
                      </span>
                      <span className="text-[8px] text-muted-foreground mt-0.5">Click to Reset</span>
                    </>
                  ) : selectedStatus === 'exception_human_review' ? (
                    <>
                      <span className="text-2xl sm:text-3xl font-extrabold text-rose-600 dark:text-rose-400">
                        {exceptionInvoices}
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                        Exceptions
                      </span>
                      <span className="text-[8px] text-muted-foreground mt-0.5">Click to Reset</span>
                    </>
                  ) : selectedStatus === 'rejected' ? (
                    <>
                      <span className="text-2xl sm:text-3xl font-extrabold text-slate-600 dark:text-slate-400">
                        {rejectedInvoices}
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                        Rejected
                      </span>
                      <span className="text-[8px] text-muted-foreground mt-0.5">Click to Reset</span>
                    </>
                  ) : (
                    <>
                      <span className="text-2xl sm:text-3xl font-extrabold text-foreground">
                        {totalInvoices}
                      </span>
                      <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">
                        {totalInvoices === 1 ? 'Invoice' : 'Invoices'}
                      </span>
                      {totalInvoices > 0 && (
                        <span className="text-[8px] text-muted-foreground/70 mt-0.5">Click slice</span>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Interactive Legend badges */}
            <div className="grid grid-cols-2 gap-2 pt-3 border-t border-border/50 text-xs">
              <button
                type="button"
                onClick={() => setSelectedStatus((prev) => (prev === 'paid' ? null : 'paid'))}
                className={`flex items-center gap-1.5 p-1.5 rounded-lg text-left transition-all cursor-pointer ${
                  selectedStatus === 'paid'
                    ? 'bg-emerald-500/15 ring-1 ring-emerald-500/40 text-foreground font-semibold'
                    : 'hover:bg-muted/60 text-muted-foreground'
                }`}
                title="Click to view Paid invoices inside circle"
              >
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 shrink-0" />
                <span className="truncate">Paid ({paidInvoices})</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedStatus((prev) => (prev === 'pending' ? null : 'pending'))}
                className={`flex items-center gap-1.5 p-1.5 rounded-lg text-left transition-all cursor-pointer ${
                  selectedStatus === 'pending'
                    ? 'bg-amber-500/15 ring-1 ring-amber-500/40 text-foreground font-semibold'
                    : 'hover:bg-muted/60 text-muted-foreground'
                }`}
                title="Click to view Pending invoices inside circle"
              >
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500 shrink-0" />
                <span className="truncate">Pending ({pendingInvoices})</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedStatus((prev) => (prev === 'exception_human_review' ? null : 'exception_human_review'))}
                className={`flex items-center gap-1.5 p-1.5 rounded-lg text-left transition-all cursor-pointer ${
                  selectedStatus === 'exception_human_review'
                    ? 'bg-rose-500/15 ring-1 ring-rose-500/40 text-foreground font-semibold'
                    : 'hover:bg-muted/60 text-muted-foreground'
                }`}
                title="Click to view Exceptions inside circle"
              >
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500 shrink-0" />
                <span className="truncate">Exceptions ({exceptionInvoices})</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedStatus((prev) => (prev === 'rejected' ? null : 'rejected'))}
                className={`flex items-center gap-1.5 p-1.5 rounded-lg text-left transition-all cursor-pointer ${
                  selectedStatus === 'rejected'
                    ? 'bg-slate-500/15 ring-1 ring-slate-500/40 text-foreground font-semibold'
                    : 'hover:bg-muted/60 text-muted-foreground'
                }`}
                title="Click to view Rejected invoices inside circle"
              >
                <span className="h-2.5 w-2.5 rounded-full bg-slate-500 shrink-0" />
                <span className="truncate">Rejected ({rejectedInvoices})</span>
              </button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 4. Secondary Analytics Row: Top Vendor Exposure & High-Priority Exceptions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Top 5 Vendors Exposure */}
        <Card className="shadow-xs border-border/80 bg-card text-card-foreground">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Building2 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                Top Vendor Exposure
              </CardTitle>
              <Link to="/invoices" className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline">
                View All
              </Link>
            </div>
            <CardDescription className="text-xs">
              Largest vendor accounts by total invoiced volume
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-1">
            <div className="space-y-3">
              {topVendorsData.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-8">No vendor invoices available</p>
              ) : (
                topVendorsData.map((v) => {
                  const maxAmount = topVendorsData[0]?.amount || 1
                  const pct = Math.min(100, Math.round((v.amount / maxAmount) * 100))
                  return (
                    <div key={v.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-foreground truncate max-w-[160px]">{v.fullName}</span>
                        <span className="font-mono text-muted-foreground">{formatCurrency(v.amount)}</span>
                      </div>
                      <div className="h-2 w-full bg-muted rounded-full overflow-hidden flex">
                        <div
                          className="h-full bg-indigo-600 rounded-full transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </CardContent>
        </Card>

        {/* High-Priority Exceptions Widget (2 cols) */}
        <Card className="lg:col-span-2 shadow-xs border-border/80 bg-card text-card-foreground flex flex-col justify-between">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-rose-500" />
                <CardTitle className="text-sm font-bold">
                  Critical Exception Watchlist
                </CardTitle>
                <Badge variant="outline" className="text-[10px] border-rose-500/30 text-rose-600 dark:text-rose-400">
                  {exceptionInvoices} Pending Resolution
                </Badge>
              </div>
              <Link to="/reconciliation">
                <Button variant="ghost" size="xs" className="text-xs text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 gap-1 font-semibold">
                  <span>Open AI Review Queue</span>
                  <ArrowRight className="h-3 w-3" />
                </Button>
              </Link>
            </div>
            <CardDescription className="text-xs">
              Invoices with partial payments or bank discrepancies flagged for human sign-off
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            {exceptions.length === 0 ? (
              <div className="py-8 text-center flex flex-col items-center justify-center">
                <div className="p-2.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 mb-2">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <p className="text-xs font-semibold text-foreground">Zero Critical Discrepancies</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">All vendor invoices are fully reconciled with bank records.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {exceptions.slice(0, 3).map((exc) => (
                  <div
                    key={exc.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between p-3 rounded-xl bg-muted/40 border border-border/70 gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="h-8 w-8 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center font-bold text-xs shrink-0">
                        !
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-foreground">{exc.vendor_name}</span>
                          <span className="font-mono text-muted-foreground">#INV-{exc.id}</span>
                        </div>
                        <p className="text-[11px] text-muted-foreground truncate max-w-sm sm:max-w-md">
                          {exc.reasoning || exc.resolution_notes || 'Discrepancy detected during matching'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 justify-between sm:justify-end shrink-0">
                      <span className="font-bold text-foreground">{formatCurrencyDetailed(exc.amount)}</span>
                      <Link to="/reconciliation">
                        <Button size="xs" variant="outline" className="border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 text-[11px] h-7 px-2">
                          Resolve
                        </Button>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* 5. Production Audit Trail & Reconciliation Activity History Feed */}
      <Card className="shadow-xs border-border/80 bg-card text-card-foreground">
        <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <CardTitle className="text-sm font-bold flex items-center gap-2">
              <Clock className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              Live Audit Trail & Reconciliation Feed
            </CardTitle>
            <CardDescription className="text-xs">
              Chronological log of recent invoice processing, matching events, and compliance resolutions
            </CardDescription>
          </div>
          <Link to="/history">
            <Button variant="outline" size="sm" className="text-xs h-8 gap-1.5">
              <span>View Full Audit History</span>
              <ExternalLink className="h-3 w-3" />
            </Button>
          </Link>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto border-t border-border">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-24">Invoice</TableHead>
                  <TableHead>Vendor & Remittance</TableHead>
                  <TableHead className="w-32">Amount</TableHead>
                  <TableHead className="w-28">Due Date</TableHead>
                  <TableHead className="w-36">Status</TableHead>
                  <TableHead>System & Audit Notes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentActivities.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground text-xs">
                      No recent invoice records available
                    </TableCell>
                  </TableRow>
                ) : (
                  recentActivities.map((item) => (
                    <TableRow key={item.id} className="hover:bg-muted/40 text-xs">
                      <TableCell className="font-mono font-semibold">
                        {item.invoice_number || ('INV-' + String(item.id).padStart(4, '0'))}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-semibold text-foreground">{item.vendor_name}</span>
                          <span className="text-[10px] text-muted-foreground font-mono">
                            {item.vendor_email || 'Direct ERP Invoice'}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="font-semibold text-foreground">
                        {formatCurrencyDetailed(item.amount)}
                      </TableCell>
                      <TableCell className="font-mono text-muted-foreground">
                        {item.due_date}
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={
                            item.status === 'paid'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                              : item.status === 'exception_human_review'
                              ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
                              : item.status === 'rejected'
                              ? 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30'
                              : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                          }
                        >
                          {item.status === 'paid'
                            ? 'Paid'
                            : item.status === 'exception_human_review'
                            ? 'Review Exception'
                            : item.status === 'rejected'
                            ? 'Rejected'
                            : 'Pending'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground text-[11px] truncate max-w-xs">
                        {item.reasoning || item.resolution_notes || (item.status === 'paid' ? 'Auto-matched with bank ledger credit' : 'Awaiting reconciliation run')}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* 6. Production System Telemetry Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
        <div className="p-3 rounded-xl border border-border/70 bg-card/60 flex items-center gap-2.5 text-xs">
          <div className="p-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 shrink-0">
            <Bot className="h-4 w-4" />
          </div>
          <div className="truncate">
            <p className="font-semibold text-foreground truncate">Autonomous Agent</p>
            <p className="text-[10px] text-emerald-600 font-medium flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 inline-block" />
              Online & Ready
            </p>
          </div>
        </div>

        <div className="p-3 rounded-xl border border-border/70 bg-card/60 flex items-center gap-2.5 text-xs">
          <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 shrink-0">
            <Database className="h-4 w-4" />
          </div>
          <div className="truncate">
            <p className="font-semibold text-foreground truncate">PostgreSQL Ledger</p>
            <p className="text-[10px] text-muted-foreground truncate">{totalInvoices} Records Synced</p>
          </div>
        </div>

        <div className="p-3 rounded-xl border border-border/70 bg-card/60 flex items-center gap-2.5 text-xs">
          <div className="p-2 rounded-lg bg-purple-50 dark:bg-purple-950/50 text-purple-600 shrink-0">
            <Layers className="h-4 w-4" />
          </div>
          <div className="truncate">
            <p className="font-semibold text-foreground truncate">Split Payment Scan</p>
            <p className="text-[10px] text-muted-foreground truncate">Multi-Match Active</p>
          </div>
        </div>

        <div className="p-3 rounded-xl border border-border/70 bg-card/60 flex items-center gap-2.5 text-xs">
          <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 shrink-0">
            <Mail className="h-4 w-4" />
          </div>
          <div className="truncate">
            <p className="font-semibold text-foreground truncate">Vendor Dispatch</p>
            <p className="text-[10px] text-muted-foreground truncate">
              {emailConfig?.is_configured ? 'Gmail Connected' : 'Simulated Ready'}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
