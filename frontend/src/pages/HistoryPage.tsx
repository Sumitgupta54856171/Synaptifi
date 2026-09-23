import { useEffect, useState, useCallback } from 'react'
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
  History,
  CheckCircle2,
  XCircle,
  Search,
  Loader2,
  Bot,
  UserCheck,
  DollarSign,
  TrendingUp,
  Download,
  Calendar,
  RotateCcw,
  ExternalLink,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { fetchInvoices, fetchAuditHistory } from '../services/api'
import type { Invoice } from '../types'
import { useLazyLoad } from '../hooks/useLazyLoad'
import { toast } from 'sonner'

export function HistoryPage() {
  const [historyInvoices, setHistoryInvoices] = useState<Invoice[]>([])
  const [loading, setLoading] = useState(true)
  const [viewingHistoryDetail, setViewingHistoryDetail] = useState<Invoice | null>(null)
  const [filterType, setFilterType] = useState<'all' | 'paid' | 'rejected'>('all')
  const [searchTerm, setSearchTerm] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [exportSuccess, setExportSuccess] = useState<string | null>(null)

  const loadHistory = useCallback(async () => {
    setLoading(true)
    try {
      try {
        const records = await fetchAuditHistory()
        if (Array.isArray(records)) {
          setHistoryInvoices(records.sort((a, b) => b.id - a.id))
          setLoading(false)
          return
        }
      } catch (e) {
        console.warn('Dedicated /api/history endpoint fallback to /api/invoices', e)
      }

      // Resilient fallback using Promise.allSettled
      const [paidResult, rejectedResult] = await Promise.allSettled([
        fetchInvoices('paid'),
        fetchInvoices('rejected'),
      ])
      const paidInvoices = paidResult.status === 'fulfilled' ? paidResult.value : []
      const rejectedInvoices = rejectedResult.status === 'fulfilled' ? rejectedResult.value : []
      const combined = [...paidInvoices, ...rejectedInvoices].sort((a, b) => b.id - a.id)
      setHistoryInvoices(combined)
    } catch (err: unknown) {
      console.error('Failed to load history:', err)
      toast.error('Failed to Load Audit History', {
        description: 'Unable to retrieve processed invoices. Please check your connection.',
      })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadHistory()
  }, [loadHistory])

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(val)
  }

  const formatDate = (dateStr: string) => {
    if (!dateStr) return 'N/A'
    const parts = dateStr.split('-')
    if (parts.length === 3) {
      return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    }
    return dateStr
  }

  const filteredInvoices = historyInvoices.filter((inv) => {
    if (filterType !== 'all' && inv.status !== filterType) {
      return false
    }
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase()
      const matchesSearch =
        inv.vendor_name.toLowerCase().includes(term) ||
        (inv.invoice_number && inv.invoice_number.toLowerCase().includes(term)) ||
        String(inv.id).includes(term) ||
        (inv.resolution_notes && inv.resolution_notes.toLowerCase().includes(term))
      if (!matchesSearch) return false
    }
    // Date filtering: compare against inv.due_date (formatted as YYYY-MM-DD)
    if (startDate) {
      const compareDate = inv.due_date || (inv.created_at ? inv.created_at.slice(0, 10) : '')
      if (compareDate && compareDate < startDate) {
        return false
      }
    }
    if (endDate) {
      const compareDate = inv.due_date || (inv.created_at ? inv.created_at.slice(0, 10) : '')
      if (compareDate && compareDate > endDate) {
        return false
      }
    }
    return true
  })

  const setQuickDate = (preset: 'all' | 'this_month' | 'last_30_days' | 'this_year') => {
    const now = new Date()
    if (preset === 'all') {
      setStartDate('')
      setEndDate('')
      return
    }
    if (preset === 'this_month') {
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1)
      const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0)
      setStartDate(firstDay.toISOString().split('T')[0])
      setEndDate(lastDay.toISOString().split('T')[0])
      return
    }
    if (preset === 'last_30_days') {
      const past = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
      setStartDate(past.toISOString().split('T')[0])
      setEndDate(now.toISOString().split('T')[0])
      return
    }
    if (preset === 'this_year') {
      const firstDay = new Date(now.getFullYear(), 0, 1)
      const lastDay = new Date(now.getFullYear(), 11, 31)
      setStartDate(firstDay.toISOString().split('T')[0])
      setEndDate(lastDay.toISOString().split('T')[0])
      return
    }
  }

  const handleExportCSV = () => {
    if (filteredInvoices.length === 0) {
      toast.info('No Records to Export', {
        description: 'No invoice records match the selected date range and filters.',
      })
      return
    }

    const headers = [
      'Invoice Number',
      'Vendor Name',
      'Amount ($)',
      'Due Date',
      'Outcome',
      'Matched Bank Ledger Reference',
      'Decision Source',
      'AI Reasoning & Audit Notes',
      'Created Date',
    ]

    const escapeCsv = (val: unknown): string => {
      if (val === null || val === undefined) return '""'
      const str = String(val).replace(/"/g, '""')
      return `"${str}"`
    }

    const rows = filteredInvoices.map((inv) => {
      const notes = inv.resolution_notes || inv.reasoning || ''
      const lowerNotes = notes.toLowerCase()
      let decisionSrc = 'AI Agent (Auto-Reconciled)'
      if (lowerNotes.includes('human review') || lowerNotes.includes('cfo')) {
        decisionSrc = 'Human Reviewer'
      } else if (inv.status === 'rejected') {
        decisionSrc = 'Human Reviewer (Rejected)'
      }

      return [
        escapeCsv(inv.invoice_number || ('INV-' + String(inv.id).padStart(4, '0'))),
        escapeCsv(inv.vendor_name),
        escapeCsv(Number(inv.amount || 0).toFixed(2)),
        escapeCsv(inv.due_date || ''),
        escapeCsv(inv.status.toUpperCase()),
        escapeCsv(inv.matched_ledger_id ? `TXN-${String(inv.matched_ledger_id).padStart(4, '0')}` : 'N/A'),
        escapeCsv(decisionSrc),
        escapeCsv(notes),
        escapeCsv(inv.created_at ? inv.created_at.slice(0, 19).replace('T', ' ') : ''),
      ].join(',')
    })

    const csvContent = '\uFEFF' + [headers.map(escapeCsv).join(','), ...rows].join('\r\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)

    const link = document.createElement('a')
    link.href = url
    let datePart = ''
    if (startDate && endDate) {
      datePart = `_${startDate}_to_${endDate}`
    } else if (startDate) {
      datePart = `_from_${startDate}`
    } else if (endDate) {
      datePart = `_up_to_${endDate}`
    } else {
      datePart = `_${new Date().toISOString().split('T')[0]}`
    }
    link.download = `reconciliation_history${datePart}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)

    setExportSuccess(`Exported ${filteredInvoices.length} history records to CSV successfully!`)
    toast.success('Audit Report Exported', {
      description: `Downloaded CSV with ${filteredInvoices.length} reconciled & rejected invoice records.`,
    })
    setTimeout(() => setExportSuccess(null), 4000)
  }

  // Scroll-based progressive lazy loading
  const {
    visibleItems: visibleInvoices,
    hasMore: hasMoreInvoices,
    isLoadingMore: loadingMoreInvoices,
    sentinelRef: historySentinelRef,
    visibleCount: visibleInvoicesCount,
    totalCount: totalInvoicesCount,
    loadMore: loadMoreInvoices,
    loadAll: loadAllInvoices,
  } = useLazyLoad(filteredInvoices, {
    batchSize: 15,
    stepSize: 10,
    resetKey: `${filterType}-${searchTerm}-${startDate}-${endDate}`,
  })

  // Calculations
  const paidList = historyInvoices.filter((i) => i.status === 'paid')
  const totalPaidVolume = paidList.reduce((sum, i) => sum + (i.amount || 0), 0)
  const rejectedCount = historyInvoices.filter((i) => i.status === 'rejected').length

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Reconciliation & Decision History
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Complete audit trail of all finalized invoices (Paid and Rejected) with explicit AI matching rationale and human reviewer notes.
        </p>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="shadow-xs border-border/80">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Total Resolved
            </CardTitle>
            <div className="p-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600">
              <History className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight">
              {loading ? '—' : historyInvoices.length}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Finalized lifecycle invoices
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-xs border-border/80">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Total Paid Volume
            </CardTitle>
            <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600">
              <DollarSign className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">
              {loading ? '—' : formatCurrency(totalPaidVolume)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {paidList.length} approved / auto-reconciled
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-xs border-border/80">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Rejected Invoices
            </CardTitle>
            <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600">
              <XCircle className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-rose-600 dark:text-rose-400">
              {loading ? '—' : rejectedCount}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Disputed or blocked by human review
            </p>
          </CardContent>
        </Card>
      </div>

      {/* History Table */}
      <Card className="shadow-sm border-border">
        <CardHeader className="flex flex-col gap-4 pb-4">
          {/* Header row: Title + Record count badge, and Export CSV button */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <CardTitle className="text-base font-bold">Audit History Records</CardTitle>
                <Badge variant="secondary" className="px-2 py-0.5 text-xs">
                  {filteredInvoices.length} Invoices
                </Badge>
              </div>
              <CardDescription className="text-xs mt-0.5">
                Showing closed items with AI reasoning, date filters, and reviewer notes
              </CardDescription>
            </div>

            <div className="flex items-center gap-2">
              <Button
                onClick={handleExportCSV}
                disabled={loading || filteredInvoices.length === 0}
                size="sm"
                className="gap-2 font-medium shadow-xs"
                variant="default"
              >
                <Download className="h-4 w-4" />
                Export CSV
                {filteredInvoices.length > 0 && (
                  <span className="ml-1 text-[11px] bg-primary-foreground/20 px-1.5 py-0.5 rounded-full font-mono">
                    {filteredInvoices.length}
                  </span>
                )}
              </Button>
            </div>
          </div>

          {/* Filter Toolbar: Date range picker, quick presets, search, and status tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border/60">
            {/* Date Filters & Presets */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium mr-1">
                <Calendar className="h-3.5 w-3.5" />
                <span>Date Range:</span>
              </div>

              <div className="flex items-center gap-1.5">
                <Input
                  type="date"
                  aria-label="Start date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="h-8 text-xs w-36 px-2"
                  placeholder="From"
                />
                <span className="text-xs text-muted-foreground">to</span>
                <Input
                  type="date"
                  aria-label="End date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="h-8 text-xs w-36 px-2"
                  placeholder="To"
                />
                {(startDate || endDate) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setStartDate('')
                      setEndDate('')
                    }}
                    title="Clear date filter"
                    className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground"
                  >
                    <RotateCcw className="h-3.5 w-3.5 mr-1" />
                    Reset
                  </Button>
                )}
              </div>

              {/* Quick Presets */}
              <div className="hidden lg:flex items-center gap-1 bg-muted/50 p-0.5 rounded-md border border-border/50 text-[11px]">
                <button
                  type="button"
                  onClick={() => setQuickDate('this_month')}
                  className="px-2 py-0.5 rounded hover:bg-background hover:text-foreground transition text-muted-foreground"
                >
                  This Month
                </button>
                <button
                  type="button"
                  onClick={() => setQuickDate('last_30_days')}
                  className="px-2 py-0.5 rounded hover:bg-background hover:text-foreground transition text-muted-foreground"
                >
                  Last 30 Days
                </button>
                <button
                  type="button"
                  onClick={() => setQuickDate('this_year')}
                  className="px-2 py-0.5 rounded hover:bg-background hover:text-foreground transition text-muted-foreground"
                >
                  This Year
                </button>
              </div>
            </div>

            {/* Search and Status Tabs */}
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-56">
                <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  placeholder="Search vendor or notes..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-8 h-8 text-xs"
                />
              </div>

              <div className="flex items-center gap-1 bg-muted/60 p-0.5 rounded-lg border border-border">
                {(['all', 'paid', 'rejected'] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setFilterType(tab)}
                    className={`px-3 py-1 rounded-md text-[11px] font-medium transition ${
                      filterType === tab
                        ? 'bg-background text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {tab === 'all'
                      ? 'All'
                      : tab === 'paid'
                      ? 'Paid'
                      : 'Rejected'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </CardHeader>

        {exportSuccess && (
          <div className="mx-6 mb-3 p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span className="font-medium">{exportSuccess}</span>
            </div>
            <button
              onClick={() => setExportSuccess(null)}
              className="text-emerald-700 dark:text-emerald-400 hover:underline text-xs font-semibold px-2"
            >
              Dismiss
            </button>
          </div>
        )}

        <CardContent className="p-0">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center text-muted-foreground">
              <Loader2 className="h-7 w-7 animate-spin mb-2 text-primary" />
              <p className="text-sm font-medium">Loading history logs...</p>
            </div>
          ) : filteredInvoices.length === 0 ? (
            <div className="py-14 px-4 text-center">
              <History className="h-9 w-9 text-muted-foreground/50 mx-auto mb-2" />
              <p className="text-sm font-medium text-foreground">No resolved invoices found</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Invoices will appear here once they are marked as 'paid' via AI matching or approved/rejected via the Exception Queue.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="w-full table-fixed min-w-[900px]">
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead className="w-[11%]">ID</TableHead>
                    <TableHead className="w-[18%]">Vendor</TableHead>
                    <TableHead className="w-[11%]">Amount</TableHead>
                    <TableHead className="w-[11%]">Due Date</TableHead>
                    <TableHead className="w-[11%]">Outcome</TableHead>
                    <TableHead className="w-[12%]">Bank Record</TableHead>
                    <TableHead className="w-[26%]">AI Reasoning & Audit Notes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleInvoices.map((inv) => {
                    const isHumanAction =
                      inv.resolution_notes?.toLowerCase().includes('human review') ||
                      inv.resolution_notes?.toLowerCase().includes('cfo')
                    const isAIAction =
                      inv.resolution_notes?.toLowerCase().includes('ai agent') ||
                      inv.resolution_notes?.toLowerCase().includes('auto-reconciled')
                    const noteText = inv.resolution_notes || inv.reasoning || 'No audit notes recorded'

                    return (
                      <TableRow key={inv.id} className="hover:bg-muted/30">
                        <TableCell className="font-mono text-xs font-semibold truncate" title={inv.invoice_number || ('INV-' + String(inv.id).padStart(4, '0'))}>
                          {inv.invoice_number || ('INV-' + String(inv.id).padStart(4, '0'))}
                        </TableCell>
                        <TableCell className="font-medium text-foreground truncate" title={inv.vendor_name}>
                          {inv.vendor_name}
                        </TableCell>
                        <TableCell className="font-semibold text-foreground whitespace-nowrap">
                          {formatCurrency(inv.amount)}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                          {formatDate(inv.due_date)}
                        </TableCell>
                        <TableCell>
                          {inv.status === 'paid' ? (
                            <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 gap-1 font-medium">
                              <CheckCircle2 className="h-3 w-3" /> Paid
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-rose-600 dark:text-rose-400 border-rose-500/30 gap-1 font-medium bg-rose-500/10">
                              <XCircle className="h-3 w-3" /> Rejected
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-xs font-mono whitespace-nowrap">
                          {inv.matched_ledger_id ? (
                            <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                              TXN-{String(inv.matched_ledger_id).padStart(4, '0')}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="overflow-hidden">
                          <div className="flex flex-col gap-1 max-w-full">
                            <div className="flex items-center gap-1.5 truncate">
                              {isHumanAction ? (
                                <UserCheck className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
                              ) : isAIAction ? (
                                <Bot className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                              ) : (
                                <TrendingUp className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                              )}
                              <span
                                className="text-[11px] text-muted-foreground truncate leading-tight font-medium"
                                title={noteText}
                              >
                                {noteText}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setViewingHistoryDetail(inv)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 hover:underline transition-colors self-start"
                            >
                              <ExternalLink className="h-2.5 w-2.5" />
                              <span>View Full Detail</span>
                            </button>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>

              {/* Lazy Loading Sentinel Bar */}
              <div
                ref={historySentinelRef}
                className="p-3 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-muted-foreground bg-muted/20"
              >
                <div className="flex items-center gap-2">
                  {loadingMoreInvoices && <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />}
                  <span>
                    Showing {visibleInvoicesCount} of {totalInvoicesCount}{' '}
                    {totalInvoicesCount === 1 ? 'record' : 'records'}
                  </span>
                </div>
                {hasMoreInvoices ? (
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-muted-foreground hidden md:inline">
                      Auto-loading on scroll
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={loadingMoreInvoices}
                      onClick={loadMoreInvoices}
                      className="h-7 text-xs px-2.5"
                    >
                      {loadingMoreInvoices ? (
                        <>
                          <Loader2 className="h-3 w-3 animate-spin mr-1" />
                          Loading...
                        </>
                      ) : (
                        'Load More (+10)'
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={loadAllInvoices}
                      className="h-7 text-xs px-2.5 text-primary hover:text-primary hover:bg-primary/10"
                    >
                      Show All ({totalInvoicesCount})
                    </Button>
                  </div>
                ) : totalInvoicesCount > 0 ? (
                  <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    All history records loaded
                  </span>
                ) : null}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Comprehensive Audit & Reasoning Detail Dialog Modal */}
      {viewingHistoryDetail && (
        <Dialog open={true} onOpenChange={() => setViewingHistoryDetail(null)}>
          <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400">
                  <Bot className="h-4 w-4" />
                </span>
                <DialogTitle className="text-base font-bold">
                  Audit Trail & AI Reasoning Breakdown
                </DialogTitle>
              </div>
              <DialogDescription className="text-xs text-muted-foreground">
                Detailed reconciliation diagnostics, linked transaction records, and auditor remarks for Invoice #{viewingHistoryDetail.invoice_number || viewingHistoryDetail.id}.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 bg-muted/40 rounded-xl border border-border/80">
                <div>
                  <span className="text-muted-foreground">Invoice #:</span>
                  <p className="font-mono font-semibold text-foreground">
                    {viewingHistoryDetail.invoice_number || ('INV-' + String(viewingHistoryDetail.id).padStart(4, '0'))}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">Vendor:</span>
                  <p className="font-semibold text-foreground truncate">{viewingHistoryDetail.vendor_name}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Amount:</span>
                  <p className="font-semibold text-foreground">{formatCurrency(viewingHistoryDetail.amount)}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Due Date:</span>
                  <p className="font-mono text-foreground">{formatDate(viewingHistoryDetail.due_date)}</p>
                </div>
              </div>

              {viewingHistoryDetail.matched_ledger_id && (
                <div className="p-2.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 flex items-center justify-between">
                  <span className="font-medium">Linked Bank Transaction:</span>
                  <span className="font-mono font-bold">#TXN-{String(viewingHistoryDetail.matched_ledger_id).padStart(4, '0')}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <span className="font-semibold text-foreground">Complete AI Reasoning & Audit Notes:</span>
                <div className="p-3 bg-muted/60 border border-border/80 rounded-xl text-foreground font-sans text-xs leading-relaxed whitespace-pre-wrap">
                  {viewingHistoryDetail.resolution_notes || viewingHistoryDetail.reasoning || 'No specific audit notes recorded.'}
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setViewingHistoryDetail(null)}
                className="text-xs h-8"
              >
                Close Audit View
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
