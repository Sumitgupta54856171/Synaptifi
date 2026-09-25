import { useState } from 'react'
import { Card, CardHeader, CardContent } from '@/components/ui/card'
import { CheckCircle2 } from 'lucide-react'
import { toast } from 'sonner'
import type { Invoice } from '../types'
import { useAuditHistory } from '../hooks/useHistory'
import {
  HistoryMetricCards,
  HistoryFilters,
  HistoryTable,
  HistoryDetailModal,
} from '../components/history'

export function HistoryPage() {
  const { data: historyInvoices = [], isLoading } = useAuditHistory()

  const [viewingHistoryDetail, setViewingHistoryDetail] = useState<Invoice | null>(null)
  const [filterType, setFilterType] = useState<'all' | 'paid' | 'rejected'>('all')
  const [searchTerm, setSearchTerm] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [exportSuccess, setExportSuccess] = useState<string | null>(null)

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

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Reconciliation &amp; Decision History
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Complete audit trail of all finalized invoices (Paid and Rejected) with explicit AI matching rationale and human reviewer notes.
        </p>
      </div>

      {/* Metric Cards */}
      <HistoryMetricCards invoices={historyInvoices} loading={isLoading} />

      {/* History Table Card with Filters */}
      <Card className="shadow-sm border-border">
        <CardHeader className="p-4 sm:p-6 pb-2">
          <HistoryFilters
            totalCount={historyInvoices.length}
            filteredCount={filteredInvoices.length}
            searchTerm={searchTerm}
            startDate={startDate}
            endDate={endDate}
            filterType={filterType}
            loading={isLoading}
            onSearchChange={setSearchTerm}
            onStartDateChange={setStartDate}
            onEndDateChange={setEndDate}
            onFilterTypeChange={setFilterType}
            onResetDates={() => {
              setStartDate('')
              setEndDate('')
            }}
            onQuickDate={setQuickDate}
            onExportCSV={handleExportCSV}
          />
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
          <HistoryTable
            invoices={filteredInvoices}
            loading={isLoading}
            filterType={filterType}
            searchTerm={searchTerm}
            startDate={startDate}
            endDate={endDate}
            onViewDetail={(inv) => setViewingHistoryDetail(inv)}
          />
        </CardContent>
      </Card>

      {/* Audit Detail Modal */}
      <HistoryDetailModal
        invoice={viewingHistoryDetail}
        onClose={() => setViewingHistoryDetail(null)}
      />
    </div>
  )
}
