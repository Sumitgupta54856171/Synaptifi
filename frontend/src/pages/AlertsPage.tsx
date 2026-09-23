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
  AlertTriangle,
  Clock,
  Mail,
  Download,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Search,
  Send,
  Loader2,
  FileSpreadsheet,
  AlertCircle,
  ShieldAlert,
  ArrowUpRight,
} from 'lucide-react'
import {
  fetchAlertIssues,
  sendAlertReport,
  escalate48hIssue,
  resolveAlertIssue,
} from '../services/api'
import type { AlertIssueItem, AlertIssueListResponse } from '../types'
import { useAuth } from '../context/AuthContext'

export function AlertsPage() {
  const { user } = useAuth()
  const [data, setData] = useState<AlertIssueListResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'overdue_48h' | 'resolved'>('all')

  // CSV Email modal state
  const [emailModalOpen, setEmailModalOpen] = useState(false)
  const [recipientEmail, setRecipientEmail] = useState('')
  const [includeResolvedInEmail, setIncludeResolvedInEmail] = useState(false)
  const [sendingEmail, setSendingEmail] = useState(false)

  // Resolve issue modal state
  const [resolveModalOpen, setResolveModalOpen] = useState(false)
  const [selectedIssue, setSelectedIssue] = useState<AlertIssueItem | null>(null)
  const [resolveAction, setResolveAction] = useState<'paid' | 'rejected'>('paid')
  const [resolveNotes, setResolveNotes] = useState('')
  const [resolving, setResolving] = useState(false)

  // 48h escalating state
  const [escalatingId, setEscalatingId] = useState<number | null>(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetchAlertIssues(true)
      setData(res)
    } catch (err: unknown) {
      console.error('Failed to load alert issues:', err)
      const msg = err instanceof Error ? err.message : 'Could not load alert issues'
      toast.error('Alert Sync Error', { description: msg })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  useEffect(() => {
    if (user?.email && !recipientEmail) {
      setRecipientEmail(user.email)
    }
  }, [user, recipientEmail])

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
      const res = await escalate48hIssue(issue.invoice_id, user?.email)
      toast.success('48-Hour Escalation Dispatched', {
        description: `Follow-up notification sent to ${res.recipient_email} for Invoice ${issue.invoice_number || ('INV-' + String(res.invoice_id).padStart(4, '0'))}.`,
      })
      await loadData()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to escalate'
      toast.error('Escalation Failed', { description: msg })
    } finally {
      setEscalatingId(null)
    }
  }

  // Handle Send Report with CSV
  const handleSendReport = async (e: React.FormEvent) => {
    e.preventDefault()
    const target = recipientEmail.trim()
    if (!target) {
      toast.error('Email Required', { description: 'Please provide a valid recipient email address.' })
      return
    }

    setSendingEmail(true)
    try {
      const res = await sendAlertReport({
        recipient_email: target,
        include_resolved: includeResolvedInEmail,
      })
      toast.success('Executive Report Dispatched', {
        description: `CSV file (${res.csv_filename}) and issue summary delivered to ${res.recipient_email}.`,
      })
      setEmailModalOpen(false)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to send CSV report'
      toast.error('Dispatch Failed', { description: msg })
    } finally {
      setSendingEmail(false)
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

  // Handle Resolve Issue Submit
  const handleResolveSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedIssue) return

    setResolving(true)
    try {
      await resolveAlertIssue(selectedIssue.invoice_id, resolveAction, resolveNotes)
      toast.success('Issue Resolved', {
        description: `Invoice ${selectedIssue.invoice_number || ('INV-' + String(selectedIssue.invoice_id).padStart(4, '0'))} status updated to ${resolveAction.toUpperCase()}.`,
      })
      setResolveModalOpen(false)
      setSelectedIssue(null)
      setResolveNotes('')
      await loadData()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Resolution failed'
      toast.error('Resolution Error', { description: msg })
    } finally {
      setResolving(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
              <AlertTriangle className="h-6 w-6" />
            </span>
            Alert Center &amp; 48h Escalations
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Track unresolved invoice discrepancies, monitor 48-hour return follow-ups, and dispatch executive CSV reports to your email.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={loadData}
            disabled={loading}
            className="cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleDownloadCSV}
            className="cursor-pointer"
          >
            <Download className="h-4 w-4 mr-2" />
            Export CSV
          </Button>

          <Button
            size="sm"
            onClick={() => setEmailModalOpen(true)}
            className="bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs cursor-pointer"
          >
            <Mail className="h-4 w-4 mr-2" />
            Send CSV to My Email
          </Button>
        </div>
      </div>

      {/* KPI Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <Card className="border-border shadow-xs">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase font-medium flex items-center justify-between">
              Total Tracked
              <ShieldAlert className="h-4 w-4 text-muted-foreground" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold text-foreground">
              {data?.total_issues ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">All evaluated invoices</p>
          </CardContent>
        </Card>

        <Card className="border-border shadow-xs bg-amber-500/5 dark:bg-amber-500/10 border-amber-500/20">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase font-medium text-amber-700 dark:text-amber-400 flex items-center justify-between">
              Open / Unresolved
              <AlertCircle className="h-4 w-4 text-amber-600" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold text-amber-700 dark:text-amber-400">
              {data?.open_count ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-amber-600/80 dark:text-amber-400/80">Pending human resolution</p>
          </CardContent>
        </Card>

        <Card className="border-border shadow-xs bg-rose-500/5 dark:bg-rose-500/10 border-rose-500/20">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase font-medium text-rose-700 dark:text-rose-400 flex items-center justify-between">
              Overdue &gt; 48 Hours
              <Clock className="h-4 w-4 text-rose-600" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold text-rose-700 dark:text-rose-400">
              {data?.overdue_48h_count ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-rose-600/80 dark:text-rose-400/80">Urgent escalation required</p>
          </CardContent>
        </Card>

        <Card className="border-border shadow-xs">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase font-medium flex items-center justify-between">
              Resolved Issues
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {data?.resolved_count ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">Marked paid &amp; cleared</p>
          </CardContent>
        </Card>

        <Card className="border-border shadow-xs bg-indigo-500/5 dark:bg-indigo-500/10 border-indigo-500/20">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase font-medium text-indigo-700 dark:text-indigo-400 flex items-center justify-between">
              Capital at Risk
              <ArrowUpRight className="h-4 w-4 text-indigo-600" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold text-indigo-700 dark:text-indigo-400">
              ${(data?.total_at_risk_amount ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-indigo-600/80 dark:text-indigo-400/80">Open discrepancy exposure</p>
          </CardContent>
        </Card>
      </div>

      {/* Filter & Search Bar */}
      <Card className="border-border shadow-xs">
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            {/* Search Input */}
            <div className="relative w-full sm:max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by vendor, invoice ID, or issue..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 bg-background"
              />
            </div>

            {/* Filter Tabs */}
            <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
              <Button
                variant={statusFilter === 'all' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setStatusFilter('all')}
                className="cursor-pointer text-xs"
              >
                All Issues ({data?.total_issues ?? 0})
              </Button>
              <Button
                variant={statusFilter === 'open' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setStatusFilter('open')}
                className="cursor-pointer text-xs"
              >
                Open ({data?.open_count ?? 0})
              </Button>
              <Button
                variant={statusFilter === 'overdue_48h' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setStatusFilter('overdue_48h')}
                className="cursor-pointer text-xs text-rose-600 dark:text-rose-400"
              >
                &gt; 48h Overdue ({data?.overdue_48h_count ?? 0})
              </Button>
              <Button
                variant={statusFilter === 'resolved' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setStatusFilter('resolved')}
                className="cursor-pointer text-xs text-emerald-600 dark:text-emerald-400"
              >
                Resolved ({data?.resolved_count ?? 0})
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Issues Table */}
      <Card className="border-border shadow-xs">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base font-semibold">Active Discrepancy &amp; Return Follow-ups</CardTitle>
              <CardDescription className="text-xs">
                Showing {filteredIssues.length} invoices matching current criteria.
              </CardDescription>
            </div>
            {filteredIssues.length > 0 && (
              <Badge variant="outline" className="font-mono text-xs">
                {filteredIssues.length} records
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="py-16 text-center text-muted-foreground flex flex-col items-center gap-3">
              <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
              <p className="text-sm">Scanning database for unresolved invoice issues...</p>
            </div>
          ) : filteredIssues.length === 0 ? (
            <div className="py-16 text-center text-muted-foreground flex flex-col items-center gap-2">
              <CheckCircle2 className="h-10 w-10 text-emerald-500" />
              <p className="text-sm font-medium text-foreground">No Discrepancies Found</p>
              <p className="text-xs max-w-sm text-muted-foreground">
                All invoices matching this view are either reconciled or within acceptable operating parameters.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead className="w-28 font-semibold">Invoice #</TableHead>
                    <TableHead className="font-semibold">Vendor &amp; Contact</TableHead>
                    <TableHead className="font-semibold">Amount</TableHead>
                    <TableHead className="font-semibold">Due Date</TableHead>
                    <TableHead className="font-semibold">Hours Open</TableHead>
                    <TableHead className="font-semibold">48h Status</TableHead>
                    <TableHead className="font-semibold">Issue Reasoning</TableHead>
                    <TableHead className="text-right font-semibold">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredIssues.map((issue) => {
                    const isResolved = issue.status === 'paid'
                    return (
                      <TableRow
                        key={issue.id}
                        className={issue.is_overdue_48h ? 'bg-rose-500/5 dark:bg-rose-500/10' : undefined}
                      >
                        <TableCell className="font-mono text-xs font-semibold text-foreground">
                          {issue.invoice_number || ('INV-' + String(issue.invoice_id).padStart(4, '0'))}
                        </TableCell>
                        <TableCell>
                          <div className="font-medium text-foreground text-sm">{issue.vendor_name}</div>
                          <div className="text-xs text-muted-foreground">{issue.vendor_email || 'No email registered'}</div>
                        </TableCell>
                        <TableCell className="font-mono font-semibold text-sm text-foreground">
                          ${issue.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                          {issue.due_date}
                        </TableCell>
                        <TableCell className="text-xs font-medium">
                          <span className="flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                            {issue.hours_open}h
                          </span>
                        </TableCell>
                        <TableCell>
                          {isResolved ? (
                            <Badge variant="outline" className="text-emerald-600 border-emerald-500/30 bg-emerald-500/10 text-xs">
                              Resolved
                            </Badge>
                          ) : issue.is_overdue_48h ? (
                            <Badge variant="destructive" className="text-xs font-semibold animate-pulse">
                              Overdue &gt; 48h
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-amber-600 border-amber-500/30 bg-amber-500/10 text-xs">
                              Within 48h
                            </Badge>
                          )}
                          {issue.escalated_48h && (
                            <div className="text-[10px] text-indigo-600 dark:text-indigo-400 font-medium mt-1">
                              ✓ 48h Escalated
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="max-w-xs text-xs text-muted-foreground">
                          <p className="truncate" title={issue.issue_description}>
                            {issue.issue_description}
                          </p>
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            {!isResolved && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleEscalate48h(issue)}
                                disabled={escalatingId === issue.invoice_id}
                                className="text-xs h-7 px-2.5 text-amber-600 hover:text-amber-700 hover:bg-amber-50 dark:hover:bg-amber-950/30 cursor-pointer"
                                title="Send 48-hour return follow-up email to vendor"
                              >
                                {escalatingId === issue.invoice_id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                                ) : (
                                  <Send className="h-3.5 w-3.5 mr-1" />
                                )}
                                48h Follow-up
                              </Button>
                            )}

                            {!isResolved ? (
                              <Button
                                size="sm"
                                onClick={() => {
                                  setSelectedIssue(issue)
                                  setResolveAction('paid')
                                  setResolveNotes('')
                                  setResolveModalOpen(true)
                                }}
                                className="text-xs h-7 px-2.5 bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                                Resolve
                              </Button>
                            ) : (
                              <span className="text-xs text-emerald-600 font-medium">Cleared</span>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Send Report with CSV Email Modal */}
      <Dialog open={emailModalOpen} onOpenChange={setEmailModalOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleSendReport}>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5 text-indigo-600" />
                Email Executive CSV Report
              </DialogTitle>
              <DialogDescription>
                Send an executive summary of remaining unresolved issues with full itemized CSV file attached to your inbox.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">
                  Recipient Email Address <span className="text-rose-500">*</span>
                </label>
                <Input
                  type="email"
                  placeholder="cfo@company.com"
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  required
                  className="bg-background"
                />
                <p className="text-[11px] text-muted-foreground">
                  The email will include total count, at-risk capital, vendor list preview, and attached CSV.
                </p>
              </div>

              <div className="p-3 bg-muted/50 rounded-lg border border-border space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Open Discrepancies:</span>
                  <span className="font-semibold text-foreground">{data?.open_count ?? 0}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Overdue &gt; 48 Hours:</span>
                  <span className="font-semibold text-rose-600">{data?.overdue_48h_count ?? 0}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Exposure at Risk:</span>
                  <span className="font-semibold text-foreground">
                    ${(data?.total_at_risk_amount ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="includeResolved"
                  checked={includeResolvedInEmail}
                  onChange={(e) => setIncludeResolvedInEmail(e.target.checked)}
                  className="rounded border-border text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                />
                <label htmlFor="includeResolved" className="text-xs text-foreground cursor-pointer">
                  Include cleared/resolved records in CSV attachment
                </label>
              </div>
            </div>

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEmailModalOpen(false)}
                disabled={sendingEmail}
                className="cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={sendingEmail}
                className="bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
              >
                {sendingEmail ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    Dispatching Email...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4 mr-2" />
                    Dispatch CSV Report
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Resolve Issue Modal */}
      <Dialog open={resolveModalOpen} onOpenChange={setResolveModalOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleResolveSubmit}>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                Resolve Issue for Invoice {selectedIssue?.invoice_number || ('INV-' + String(selectedIssue?.invoice_id).padStart(4, '0'))}
              </DialogTitle>
              <DialogDescription>
                Vendor: <strong>{selectedIssue?.vendor_name}</strong> &bull; Amount:{' '}
                <strong>${selectedIssue?.amount.toFixed(2)}</strong>
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Target Status</label>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant={resolveAction === 'paid' ? 'default' : 'outline'}
                    onClick={() => setResolveAction('paid')}
                    className={
                      resolveAction === 'paid'
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                        : 'cursor-pointer'
                    }
                  >
                    <CheckCircle2 className="h-4 w-4 mr-1.5" />
                    Mark as Paid
                  </Button>
                  <Button
                    type="button"
                    variant={resolveAction === 'rejected' ? 'default' : 'outline'}
                    onClick={() => setResolveAction('rejected')}
                    className={
                      resolveAction === 'rejected'
                        ? 'bg-rose-600 hover:bg-rose-700 text-white cursor-pointer'
                        : 'cursor-pointer'
                    }
                  >
                    <XCircle className="h-4 w-4 mr-1.5" />
                    Reject Invoice
                  </Button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">
                  Resolution Audit Note <span className="text-muted-foreground">(optional)</span>
                </label>
                <Input
                  placeholder="e.g. Bank statement manual cross-check verified on 2026-09-14"
                  value={resolveNotes}
                  onChange={(e) => setResolveNotes(e.target.value)}
                  className="bg-background"
                />
              </div>
            </div>

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setResolveModalOpen(false)}
                disabled={resolving}
                className="cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={resolving}
                className="bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
              >
                {resolving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    Saving...
                  </>
                ) : (
                  'Confirm Resolution'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
