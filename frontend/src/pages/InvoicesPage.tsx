import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { InvoiceUpload } from '../components/InvoiceUpload'
import {
  useInvoices,
  useCreateInvoice,
  useResolveException,
  useAcceptPartialMatch,
  useProcessPaymentTerms,
  useSendInvoiceReminders,
} from '../hooks/useInvoices'
import {
  InvoiceStatsCards,
  CreateInvoiceForm,
  InvoiceFilters,
  InvoiceTable,
  InvoiceDetailModal,
} from '../components/invoices'
import type { Invoice } from '../types'

export function InvoicesPage() {
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [searchTerm, setSearchTerm] = useState('')
  const [viewingInvoiceDetail, setViewingInvoiceDetail] = useState<Invoice | null>(null)
  const navigate = useNavigate()

  // TanStack Query & Mutations
  const { data: invoices = [], isLoading, refetch } = useInvoices(statusFilter)
  const createInvoiceMutation = useCreateInvoice()
  const resolveExceptionMutation = useResolveException()
  const acceptPartialMutation = useAcceptPartialMatch()
  const processTermsMutation = useProcessPaymentTerms()
  const sendRemindersMutation = useSendInvoiceReminders()

  const [resolvingId, setResolvingId] = useState<number | null>(null)
  const [acceptingPartialId, setAcceptingPartialId] = useState<number | null>(null)
  const [dispatchingId, setDispatchingId] = useState<number | null>(null)

  const handleResolveException = async (invoiceId: number, action: 'paid' | 'rejected') => {
    try {
      setResolvingId(invoiceId)
      await resolveExceptionMutation.mutateAsync({ invoiceId, action })
      if (viewingInvoiceDetail && viewingInvoiceDetail.id === invoiceId) {
        setViewingInvoiceDetail((prev) =>
          prev
            ? {
                ...prev,
                status: action,
                ai_reconciliation_scheduled: false,
                reconciliation_date: null,
                payment_terms_days: null,
                resolution_notes: `Human Review (${action.toUpperCase()}): Manually resolved by user.`,
              }
            : null
        )
      }
    } finally {
      setResolvingId(null)
    }
  }

  const handleAcceptPartialMatch = async (invoiceId: number) => {
    try {
      setAcceptingPartialId(invoiceId)
      await acceptPartialMutation.mutateAsync({ invoiceId })
      setViewingInvoiceDetail(null)
      navigate('/partial-matching#active-partial-invoices', {
        state: { highlightInvoiceId: invoiceId },
      })
    } finally {
      setAcceptingPartialId(null)
    }
  }

  const handleSendInvoiceReminders = async (invoiceId: number) => {
    try {
      setDispatchingId(invoiceId)
      await sendRemindersMutation.mutateAsync(invoiceId)
      if (viewingInvoiceDetail && viewingInvoiceDetail.id === invoiceId) {
        setViewingInvoiceDetail((prev) =>
          prev
            ? {
                ...prev,
                reminder_sent_at: new Date().toISOString(),
                vendor_reminder_sent_at: new Date().toISOString(),
              }
            : null
        )
      }
    } finally {
      setDispatchingId(null)
    }
  }

  const filteredInvoices = useMemo(() => {
    if (!searchTerm.trim()) return invoices
    const term = searchTerm.toLowerCase()
    return invoices.filter(
      (inv) =>
        inv.vendor_name.toLowerCase().includes(term) ||
        (inv.invoice_number && inv.invoice_number.toLowerCase().includes(term)) ||
        String(inv.id).includes(term) ||
        (inv.resolution_notes && inv.resolution_notes.toLowerCase().includes(term))
    )
  }, [invoices, searchTerm])

  return (
    <div className="workspace-page space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">Vendor Invoices</h1>
          <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
            Upload invoice files for automated AI extraction or manually register vendor invoices into the autonomous pipeline.
          </p>
        </div>
      </div>

      {/* KPI Stats Strip */}
      <InvoiceStatsCards invoices={invoices} />

      {/* AI Vision & Document Extraction Section */}
      <InvoiceUpload onUploadSuccess={() => refetch()} />

      {/* Form Card: Add New Invoice */}
      <CreateInvoiceForm
        submitting={createInvoiceMutation.isPending}
        onSubmitInvoice={async (payload) => {
          await createInvoiceMutation.mutateAsync(payload)
        }}
      />

      {/* Invoices List Table Section */}
      <Card className="shadow-sm border-border">
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CardTitle className="text-base font-bold">All Invoices</CardTitle>
              <Badge variant="secondary" className="px-2 py-0.5 text-xs">
                {filteredInvoices.length} Total
              </Badge>
            </div>
            <CardDescription className="text-xs">
              Comprehensive invoice register with payment terms, automated reconciliation dates, and reminder tracking.
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Filters, Search & Scan Bar */}
          <InvoiceFilters
            statusFilter={statusFilter}
            searchTerm={searchTerm}
            scanningTerms={processTermsMutation.isPending}
            totalCount={invoices.length}
            filteredCount={filteredInvoices.length}
            onStatusFilterChange={setStatusFilter}
            onSearchChange={setSearchTerm}
            onScanPaymentTerms={() => processTermsMutation.mutate()}
          />

          {/* Table with Lazy Loading Sentinel */}
          <InvoiceTable
            invoices={filteredInvoices}
            loading={isLoading}
            statusFilter={statusFilter}
            searchTerm={searchTerm}
            dispatchingId={dispatchingId}
            onViewDetail={(inv) => setViewingInvoiceDetail(inv)}
            onSendReminders={handleSendInvoiceReminders}
          />
        </CardContent>
      </Card>

      {/* Invoice Detail & Audit Remarks Modal */}
      <InvoiceDetailModal
        invoice={viewingInvoiceDetail}
        resolvingId={resolvingId}
        acceptingPartialId={acceptingPartialId}
        dispatchingId={dispatchingId}
        onClose={() => setViewingInvoiceDetail(null)}
        onResolveException={handleResolveException}
        onAcceptPartialMatch={handleAcceptPartialMatch}
        onSendInvoiceReminders={handleSendInvoiceReminders}
      />
    </div>
  )
}
