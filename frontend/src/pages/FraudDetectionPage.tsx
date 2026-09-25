import { useState, useMemo } from 'react'
import { toast } from 'sonner'
import {
  useFraudRecordsQuery,
  useVendorsQuery,
  useUploadAndCheckFraudMutation,
  useCheckInvoicesMutation,
  useScanDbInvoicesMutation,
  useExportCleanInvoicesMutation,
  useImportCleanInvoicesMutation,
  useResolveFraudRecordMutation,
  useCreateVendorMutation,
} from '../hooks/useFraud'
import {
  FraudHeader,
  FraudKpiGrid,
  FraudUploadZone,
  FraudFilterBar,
  FraudInvoicesTable,
  VendorRegistryTable,
  FraudAuditModal,
  AddVendorModal,
  DEMO_TEST_SCENARIOS,
} from '../components/fraud'
import type { FraudEvaluatedInvoice, VendorCreate } from '../types'

export function FraudDetectionPage() {
  const [activeTab, setActiveTab] = useState<'all' | 'clean' | 'quarantined' | 'flagged' | 'vendors'>('all')
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedAuditInvoice, setSelectedAuditInvoice] = useState<FraudEvaluatedInvoice | null>(null)
  const [newVendorModalOpen, setNewVendorModalOpen] = useState(false)

  // TanStack Query Hooks
  const { data: invoices = [], isLoading: loadingRecords } = useFraudRecordsQuery()
  const { data: vendors = [] } = useVendorsQuery()

  const uploadMutation = useUploadAndCheckFraudMutation()
  const checkDemoMutation = useCheckInvoicesMutation()
  const scanDbMutation = useScanDbInvoicesMutation()
  const exportCsvMutation = useExportCleanInvoicesMutation()
  const importCleanMutation = useImportCleanInvoicesMutation()
  const resolveMutation = useResolveFraudRecordMutation()
  const createVendorMutation = useCreateVendorMutation()

  // Summary Computation
  const summary = useMemo(() => {
    let cleanCount = 0
    let quarCount = 0
    let flagCount = 0
    let bankImpCount = 0
    let domainSpoofCount = 0
    let ghostCount = 0
    let volAnomalyCount = 0
    let cleanAmt = 0
    let quarAmt = 0

    for (const inv of invoices) {
      if (inv.is_clean) {
        cleanCount++
        cleanAmt += inv.amount
      } else if (inv.status === 'quarantined') {
        quarCount++
        quarAmt += inv.amount
      } else {
        flagCount++
      }

      for (const sig of inv.signals || []) {
        if (sig.signal_type === 'bank_account_hijack') bankImpCount++
        if (sig.signal_type === 'domain_email_spoofing') domainSpoofCount++
        if (sig.signal_type === 'ghost_vendor_shell') ghostCount++
        if (sig.signal_type === 'volume_anomaly') volAnomalyCount++
      }
    }

    return {
      total_scanned: invoices.length,
      clean_count: cleanCount,
      quarantined_count: quarCount,
      flagged_count: flagCount,
      bank_impersonation_count: bankImpCount,
      domain_spoofing_count: domainSpoofCount,
      ghost_vendor_count: ghostCount,
      volume_anomaly_count: volAnomalyCount,
      clean_amount: cleanAmt,
      quarantined_amount: quarAmt,
    }
  }, [invoices])

  // Currency Formatter
  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val)

  // Filtered Invoices
  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      // Tab filter
      if (activeTab === 'clean' && !inv.is_clean) return false
      if (activeTab === 'quarantined' && inv.status !== 'quarantined') return false
      if (activeTab === 'flagged' && (inv.is_clean || inv.status === 'quarantined')) return false

      // Search filter
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase()
        const matchVendor = inv.vendor_name.toLowerCase().includes(q)
        const matchInvNum = (inv.invoice_number || '').toLowerCase().includes(q)
        const matchEmail = (inv.sender_email || '').toLowerCase().includes(q)
        const matchReason = (inv.reason || '').toLowerCase().includes(q)
        if (!matchVendor && !matchInvNum && !matchEmail && !matchReason) return false
      }

      return true
    })
  }, [invoices, activeTab, searchTerm])

  // Handlers
  const handleFileUpload = (file: File) => {
    const validExts = ['.pdf', '.png', '.jpg', '.jpeg', '.csv']
    const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase()
    if (!validExts.includes(ext)) {
      toast.error(`Unsupported file type "${ext}". Please upload PDF, PNG, JPG, or CSV invoice file.`)
      return
    }
    uploadMutation.mutate(file)
  }

  const handleRunDemoScenarios = () => {
    checkDemoMutation.mutate(DEMO_TEST_SCENARIOS)
  }

  const handleScanDbInvoices = () => {
    scanDbMutation.mutate()
  }

  const handleDownloadCleanCSV = () => {
    exportCsvMutation.mutate()
  }

  const handleImportCleanInvoices = () => {
    importCleanMutation.mutate(undefined)
  }

  const handleResolve = (id: number, action: 'quarantine' | 'approve_clean') => {
    resolveMutation.mutate(
      { recordId: id, action },
      {
        onSuccess: (res) => {
          if (selectedAuditInvoice && selectedAuditInvoice.id === id) {
            setSelectedAuditInvoice(res.record)
          }
        },
      }
    )
  }

  const handleSaveVendor = async (vendor: VendorCreate) => {
    await createVendorMutation.mutateAsync(vendor)
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header Banner */}
      <FraudHeader
        onDownloadCleanCSV={handleDownloadCleanCSV}
        exportingCsv={exportCsvMutation.isPending}
        cleanCount={summary.clean_count}
        onImportCleanInvoices={handleImportCleanInvoices}
        importingClean={importCleanMutation.isPending}
        onScanDbInvoices={handleScanDbInvoices}
        scanningDb={scanDbMutation.isPending}
        onRunDemoScenarios={handleRunDemoScenarios}
        loadingDemo={checkDemoMutation.isPending || loadingRecords}
      />

      {/* KPI Overview Grid */}
      <FraudKpiGrid summary={summary} formatCurrency={formatCurrency} />

      {/* File Upload Zone */}
      <FraudUploadZone onFileUpload={handleFileUpload} uploading={uploadMutation.isPending} />

      {/* Filter Tabs & Search Bar */}
      <FraudFilterBar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        totalCount={invoices.length}
        cleanCount={summary.clean_count}
        quarantinedCount={summary.quarantined_count}
        flaggedCount={summary.flagged_count}
        vendorsCount={vendors.length}
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        onOpenAddVendor={() => setNewVendorModalOpen(true)}
      />

      {/* Main Content: Vendor Registry or Invoices Evaluation Table */}
      {activeTab === 'vendors' ? (
        <VendorRegistryTable vendors={vendors} formatCurrency={formatCurrency} />
      ) : (
        <FraudInvoicesTable
          invoices={filteredInvoices}
          totalCount={invoices.length}
          activeTab={activeTab}
          formatCurrency={formatCurrency}
          onSelectAuditInvoice={setSelectedAuditInvoice}
          onResolve={handleResolve}
        />
      )}

      {/* Forensic Audit Detail Dialog */}
      <FraudAuditModal
        selectedAuditInvoice={selectedAuditInvoice}
        onClose={() => setSelectedAuditInvoice(null)}
        formatCurrency={formatCurrency}
        onResolve={handleResolve}
      />

      {/* Register Trusted Vendor Dialog */}
      <AddVendorModal
        isOpen={newVendorModalOpen}
        onClose={() => setNewVendorModalOpen(false)}
        onSaveVendor={handleSaveVendor}
      />
    </div>
  )
}
