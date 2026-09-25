import { useState, useMemo } from 'react'
import { toast } from '@/components/ui/sonner'
import type { AlertIssueItem } from '../types'
import { useAuth } from '../context/AuthContext'
import {
  useAlertIssuesQuery,
  useEscalate48hMutation,
  useSendAlertReportMutation,
  useResolveAlertIssueMutation,
} from '../hooks/useAlerts'
import {
  AlertsHeader,
  AlertsMetricCards,
  AlertsFilterBar,
  AlertsTable,
  EmailReportModal,
  ResolveIssueModal,
} from '../components/alerts'

export function AlertsPage() {
  const { user } = useAuth()
  const { data, isLoading, refetch } = useAlertIssuesQuery(true)

  const escalateMutation = useEscalate48hMutation()
  const sendReportMutation = useSendAlertReportMutation()
  const resolveMutation = useResolveAlertIssueMutation()

  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'overdue_48h' | 'resolved'>('all')

  // Modals
  const [emailModalOpen, setEmailModalOpen] = useState(false)
  const [resolveModalOpen, setResolveModalOpen] = useState(false)
  const [selectedIssue, setSelectedIssue] = useState<AlertIssueItem | null>(null)
  const [escalatingId, setEscalatingId] = useState<number | null>(null)

  // Filtered issues
  const filteredIssues = useMemo(() => {
    if (!data?.issues) return []
    return data.issues.filter((issue) => {
      const matchesSearch =
        issue.vendor_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (issue.invoice_number && issue.invoice_number.toLowerCase().includes(searchTerm.toLowerCase())) ||
        issue.invoice_id.toString().includes(searchTerm) ||
        issue.issue_description.toLowerCase().includes(searchTerm.toLowerCase())

      if (!matchesSearch) return false

      if (statusFilter === 'open') return issue.status !== 'paid'
      if (statusFilter === 'overdue_48h') return issue.is_overdue_48h
      if (statusFilter === 'resolved') return issue.status === 'paid'
      return true
    })
  }, [data, searchTerm, statusFilter])

  // Handle 48h Escalation Email
  const handleEscalate48h = async (issue: AlertIssueItem) => {
    setEscalatingId(issue.invoice_id)
    try {
      await escalateMutation.mutateAsync({
        invoiceId: issue.invoice_id,
        userEmail: user?.email,
      })
    } finally {
      setEscalatingId(null)
    }
  }

  // Handle Direct CSV Download in browser
  const handleDownloadCSV = () => {
    if (!data?.issues || data.issues.length === 0) {
      toast.error('No Data', { description: 'No invoice issues available to export.' })
      return
    }

    const headers = [
      'Invoice #',
      'Vendor Name',
      'Amount',
      'Due Date',
      'Status',
      'Hours Open',
      'Overdue 48h',
      'Vendor Email',
      'Issue Description',
      'Created At',
    ]

    const rows = filteredIssues.map((item) => [
      item.invoice_number || ('INV-' + String(item.invoice_id).padStart(4, '0')),
      `"${item.vendor_name.replace(/"/g, '""')}"`,
      item.amount.toFixed(2),
      item.due_date,
      item.status,
      `${item.hours_open}h`,
      item.is_overdue_48h ? 'YES' : 'NO',
      item.vendor_email || '',
      `"${(item.issue_description || '').replace(/"/g, '""')}"`,
      item.created_at,
    ])

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', `synaptifi_alert_issues_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)

    toast.success('CSV Downloaded', { description: `Exported ${filteredIssues.length} issues successfully.` })
  }

  const handleSendReport = async (payload: { recipient_email: string; include_resolved: boolean }) => {
    await sendReportMutation.mutateAsync(payload)
  }

  const handleResolveIssue = async (payload: { invoiceId: number; action: 'paid' | 'rejected'; notes?: string }) => {
    await resolveMutation.mutateAsync(payload)
  }

  return (
    <div className="space-y-6">
      <AlertsHeader
        loading={isLoading}
        onRefresh={() => refetch()}
        onExportCSV={handleDownloadCSV}
        onOpenEmailModal={() => setEmailModalOpen(true)}
      />

      <AlertsMetricCards data={data} />

      <AlertsFilterBar
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        data={data}
      />

      <AlertsTable
        issues={filteredIssues}
        loading={isLoading}
        escalatingId={escalatingId}
        onEscalate48h={handleEscalate48h}
        onOpenResolveModal={(issue) => {
          setSelectedIssue(issue)
          setResolveModalOpen(true)
        }}
      />

      <EmailReportModal
        open={emailModalOpen}
        onOpenChange={setEmailModalOpen}
        initialEmail={user?.email}
        data={data}
        onSendReport={handleSendReport}
        isLoading={sendReportMutation.isPending}
      />

      <ResolveIssueModal
        open={resolveModalOpen}
        onOpenChange={setResolveModalOpen}
        selectedIssue={selectedIssue}
        onResolve={handleResolveIssue}
        isLoading={resolveMutation.isPending}
      />
    </div>
  )
}
export default AlertsPage
