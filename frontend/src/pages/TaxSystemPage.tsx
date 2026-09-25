import { useState, useMemo } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import type { InvoiceTaxItem, ApplyTaxRequest } from '../types'
import { useLazyLoad } from '../hooks/useLazyLoad'
import {
  useTaxInvoicesQuery,
  useTaxStatsQuery,
  useApplyInvoiceTaxMutation,
  useRemoveInvoiceTaxMutation,
} from '../hooks/useTax'
import {
  TaxHeader,
  TaxAiRuleBanner,
  TaxStatsCards,
  TaxTypeBreakdownPills,
  TaxFiltersBar,
  TaxInvoicesTable,
  ConfigureTaxModal,
} from '../components/tax'

export function TaxSystemPage() {
  const { data: invoices = [], isLoading: invoicesLoading, refetch: refetchInvoices } = useTaxInvoicesQuery(5000)
  const { data: stats, isLoading: statsLoading, refetch: refetchStats } = useTaxStatsQuery()

  const applyTaxMutation = useApplyInvoiceTaxMutation()
  const removeTaxMutation = useRemoveInvoiceTaxMutation()

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState<string>('')
  const [taxFilter, setTaxFilter] = useState<'all' | 'tax_only' | 'standard_only'>('all')
  const [taxTypeFilter, setTaxTypeFilter] = useState<string>('all')
  const [invoiceTypeFilter, setInvoiceTypeFilter] = useState<'all' | 'general' | 'payment_terms'>('all')

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false)
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceTaxItem | null>(null)

  const loading = invoicesLoading || statsLoading

  const handleRefresh = async () => {
    await Promise.all([refetchInvoices(), refetchStats()])
  }

  // Filtered invoices
  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      // Search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase()
        const matchesNum = inv.invoice_number.toLowerCase().includes(q)
        const matchesVendor = inv.vendor_name.toLowerCase().includes(q)
        if (!matchesNum && !matchesVendor) return false
      }

      // Tax Filter
      if (taxFilter === 'tax_only' && !inv.tax_applied) return false
      if (taxFilter === 'standard_only' && inv.tax_applied) return false

      // Tax Type Filter
      if (taxTypeFilter !== 'all') {
        if (!inv.tax_applied) return false
        if (inv.tax_type.toUpperCase() !== taxTypeFilter.toUpperCase()) return false
      }

      // Invoice Type Filter (General vs Payment Terms)
      if (invoiceTypeFilter === 'general' && inv.ai_reconciliation_scheduled) return false
      if (invoiceTypeFilter === 'payment_terms' && !inv.ai_reconciliation_scheduled) return false

      return true
    })
  }, [invoices, searchQuery, taxFilter, taxTypeFilter, invoiceTypeFilter])

  // Scroll-based progressive lazy loading
  const {
    visibleItems: visibleInvoices,
    hasMore: hasMoreInvoices,
    isLoadingMore: loadingMoreInvoices,
    sentinelRef: invoicesSentinelRef,
    visibleCount: visibleInvoicesCount,
    totalCount: totalInvoicesCount,
    loadMore: loadMoreInvoices,
    loadAll: loadAllInvoices,
  } = useLazyLoad(filteredInvoices, {
    batchSize: 15,
    stepSize: 10,
    resetKey: `${searchQuery}-${taxFilter}-${taxTypeFilter}-${invoiceTypeFilter}`,
  })

  const openApplyTaxModal = (item?: InvoiceTaxItem) => {
    setSelectedInvoice(item || null)
    setIsModalOpen(true)
  }

  const handleSaveTax = async (invoiceId: number, payload: ApplyTaxRequest) => {
    await applyTaxMutation.mutateAsync({ invoiceId, payload })
    setIsModalOpen(false)
  }

  const handleRemoveTax = async (item: InvoiceTaxItem) => {
    if (!window.confirm(`Are you sure you want to remove tax breakdown from invoice ${item.invoice_number}?`)) {
      return
    }
    await removeTaxMutation.mutateAsync(item.invoice_id)
  }

  const handleResetFilters = () => {
    setSearchQuery('')
    setTaxFilter('all')
    setTaxTypeFilter('all')
    setInvoiceTypeFilter('all')
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <TaxHeader onRefresh={handleRefresh} loading={loading} />

      <TaxAiRuleBanner />

      <TaxStatsCards stats={stats} />

      <TaxTypeBreakdownPills
        taxTypeBreakdown={stats?.tax_type_breakdown}
        taxTypeFilter={taxTypeFilter}
        onTaxTypeFilterChange={setTaxTypeFilter}
      />

      <Card className="shadow-xs">
        <TaxFiltersBar
          totalCount={totalInvoicesCount}
          searchQuery={searchQuery}
          onSearchQueryChange={setSearchQuery}
          taxFilter={taxFilter}
          onTaxFilterChange={setTaxFilter}
          invoiceTypeFilter={invoiceTypeFilter}
          onInvoiceTypeFilterChange={setInvoiceTypeFilter}
        />

        <CardContent className="p-0">
          <TaxInvoicesTable
            invoices={visibleInvoices}
            loading={loading}
            hasFilteredItems={filteredInvoices.length > 0}
            onResetFilters={handleResetFilters}
            onOpenApplyModal={openApplyTaxModal}
            onRemoveTax={handleRemoveTax}
            sentinelRef={invoicesSentinelRef}
            hasMore={hasMoreInvoices}
            isLoadingMore={loadingMoreInvoices}
            visibleCount={visibleInvoicesCount}
            totalCount={totalInvoicesCount}
            onLoadMore={loadMoreInvoices}
            onLoadAll={loadAllInvoices}
          />
        </CardContent>
      </Card>

      <ConfigureTaxModal
        open={isModalOpen}
        onOpenChange={setIsModalOpen}
        item={selectedInvoice}
        onSaveTax={handleSaveTax}
        isSubmitting={applyTaxMutation.isPending}
      />
    </div>
  )
}
export default TaxSystemPage
