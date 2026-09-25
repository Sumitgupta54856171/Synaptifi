import { useState, useMemo } from 'react'
import {
  useDashboardStatsQuery,
  useDashboardInvoicesQuery,
  useDashboardExceptionsQuery,
  useDashboardEmailConfigQuery,
} from '../hooks/useDashboard'
import {
  DashboardHeader,
  DashboardKpiCards,
  DashboardVolumeChart,
  DashboardStatusDonut,
  DashboardTopVendors,
  DashboardCriticalExceptions,
  DashboardAuditFeed,
  DashboardTelemetryBar,
} from '../components/dashboard'

const STATUS_COLORS: Record<string, string> = {
  paid: '#10b981',      // Emerald 500
  pending: '#f59e0b',   // Amber 500
  exception_human_review: '#f43f5e', // Rose 500
  rejected: '#64748b',  // Slate 500
}

export function DashboardPage() {
  const [selectedStatus, setSelectedStatus] = useState<string | null>(null)

  const {
    data: stats,
    isLoading: statsLoading,
    refetch: refetchStats,
  } = useDashboardStatsQuery()

  const {
    data: invoices = [],
    isLoading: invoicesLoading,
    refetch: refetchInvoices,
  } = useDashboardInvoicesQuery()

  const {
    data: exceptions = [],
    isLoading: exceptionsLoading,
    refetch: refetchExceptions,
  } = useDashboardExceptionsQuery()

  const {
    data: emailConfig,
    isLoading: emailLoading,
    refetch: refetchEmail,
  } = useDashboardEmailConfigQuery()

  const loading = statsLoading || invoicesLoading || exceptionsLoading || emailLoading

  const handleRefresh = async () => {
    await Promise.all([
      refetchStats(),
      refetchInvoices(),
      refetchExceptions(),
      refetchEmail(),
    ])
  }

  // Direct metrics derived from authoritative stats API with active invoices fallback
  const totalInvoices = stats?.total_invoices ?? (invoices?.length || 0)
  const totalInvoiceAmount =
    stats?.total_invoice_amount ??
    (invoices ? invoices.reduce((sum, inv) => sum + (inv.amount || 0), 0) : 0)
  const paidInvoices =
    stats?.paid_count ??
    (invoices ? invoices.filter((i) => i.status === 'paid').length : 0)
  const pendingInvoices =
    stats?.pending_count ??
    (invoices ? invoices.filter((i) => i.status === 'pending').length : 0)
  const rejectedInvoices =
    stats?.rejected_count ??
    (invoices ? invoices.filter((i) => i.status === 'rejected').length : 0)
  const exceptionInvoices =
    stats?.exception_count ??
    Math.max(0, totalInvoices - paidInvoices - pendingInvoices - rejectedInvoices)
  const reconciliationRate =
    stats?.reconciliation_rate_percent ??
    (totalInvoices > 0 ? (paidInvoices / totalInvoices) * 100 : 0)

  // Aggregate monthly invoice data for the timeline trend chart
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

  // Donut chart status breakdown data
  const statusPieData = useMemo(() => {
    return [
      { key: 'paid', name: 'Paid', value: paidInvoices, color: STATUS_COLORS.paid },
      { key: 'pending', name: 'Pending', value: pendingInvoices, color: STATUS_COLORS.pending },
      {
        key: 'exception_human_review',
        name: 'Exceptions',
        value: exceptionInvoices,
        color: STATUS_COLORS.exception_human_review,
      },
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
      <DashboardHeader loading={loading} onRefresh={handleRefresh} />

      <DashboardKpiCards
        loading={loading}
        totalInvoiceAmount={totalInvoiceAmount}
        totalInvoices={totalInvoices}
        reconciliationRate={reconciliationRate}
        paidInvoices={paidInvoices}
        pendingInvoices={pendingInvoices}
        exceptionInvoices={exceptionInvoices}
        stats={stats}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <DashboardVolumeChart data={monthlyChartData} />
        <DashboardStatusDonut
          totalInvoices={totalInvoices}
          statusPieData={statusPieData}
          paidInvoices={paidInvoices}
          pendingInvoices={pendingInvoices}
          exceptionInvoices={exceptionInvoices}
          rejectedInvoices={rejectedInvoices}
          selectedStatus={selectedStatus}
          onSelectStatus={setSelectedStatus}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <DashboardTopVendors topVendorsData={topVendorsData} />
        <DashboardCriticalExceptions
          exceptions={exceptions}
          exceptionInvoicesCount={exceptionInvoices}
        />
      </div>

      <DashboardAuditFeed recentActivities={recentActivities} />

      <DashboardTelemetryBar
        totalInvoices={totalInvoices}
        emailConfig={emailConfig}
      />
    </div>
  )
}
export default DashboardPage
