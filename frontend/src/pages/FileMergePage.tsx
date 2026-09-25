import { useState } from 'react'
import { toast } from '@/components/ui/sonner'
import type {
  MergeProcessResponse,
  MergedInvoiceRow,
  MergedBankLedgerRow,
  ImportInvoiceBatchItem,
  ImportLedgerBatchItem,
} from '../types'
import {
  useBillingStatusQuery,
  useMergeFilesMutation,
  useImportInvoicesBatchMutation,
  useImportLedgerBatchMutation,
} from '../hooks/useFileMerge'
import {
  FileMergeHeader,
  FileMergeNotification,
  FileMergeUploadZone,
  FileMergeSummaryCards,
  FileMergeSourceBreakdown,
  FileMergeActionHub,
  FileMergePreviewTable,
  type MergeNotificationState,
} from '../components/fileMerge'

export function FileMergePage() {
  const [mergeType, setMergeType] = useState<'invoices' | 'bank_ledger'>('invoices')
  const [files, setFiles] = useState<File[]>([])
  const [mergeResult, setMergeResult] = useState<MergeProcessResponse | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize] = useState(15)
  const [notification, setNotification] = useState<MergeNotificationState | null>(null)

  const { data: billingStatus } = useBillingStatusQuery()
  const mergeFilesMutation = useMergeFilesMutation()
  const importInvoicesMutation = useImportInvoicesBatchMutation()
  const importLedgerMutation = useImportLedgerBatchMutation()

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val)

  // Handle files selection
  const handleFilesAdded = (newFiles: FileList | File[]) => {
    const validExtensions = ['.csv', '.tsv', '.txt', '.pdf']
    const incoming = Array.from(newFiles).filter((f) => {
      const ext = f.name.substring(f.name.lastIndexOf('.')).toLowerCase()
      return validExtensions.includes(ext)
    })

    if (incoming.length === 0) {
      setNotification({
        type: 'error',
        message: 'No supported files selected. Please select CSV, TSV, TXT, or PDF files.',
      })
      return
    }

    setFiles((prev) => {
      const prevNames = new Set(prev.map((p) => p.name))
      const deduplicated = incoming.filter((f) => !prevNames.has(f.name))
      return [...prev, ...deduplicated]
    })
    setNotification(null)
  }

  const removeFile = (indexToRemove: number) => {
    setFiles((prev) => prev.filter((_, idx) => idx !== indexToRemove))
    if (mergeResult) {
      setMergeResult(null)
    }
  }

  const clearAllFiles = () => {
    setFiles([])
    setMergeResult(null)
    setNotification(null)
  }

  // Execute Merge
  const handleMerge = async () => {
    if (files.length < 2) {
      setNotification({
        type: 'error',
        message: 'Please select at least 2 files to merge and consolidate.',
      })
      return
    }

    setNotification(null)

    try {
      const result = await mergeFilesMutation.mutateAsync({ files, mergeType })
      setMergeResult(result)
      setCurrentPage(1)
      setSearchTerm('')
      const msg = `Successfully consolidated ${result.total_files} files into ${result.total_rows} standardized records (${formatCurrency(result.total_amount)}).`
      setNotification({
        type: 'success',
        message: msg,
      })
      toast.success('Files Consolidated', {
        description: msg,
      })
    } catch {
      // Mutation handles error toast
    }
  }

  // Direct CSV Download
  const handleDownloadCSV = () => {
    if (!mergeResult || !mergeResult.csv_content) return

    const blob = new Blob([mergeResult.csv_content], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `merged_${mergeType}_${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)

    const msg = `Downloaded merged ${mergeType === 'invoices' ? 'invoices' : 'bank transactions'} CSV file.`
    setNotification({
      type: 'success',
      message: msg,
    })
    toast.success('CSV Downloaded', {
      description: msg,
    })
  }

  // Direct Database Import
  const handleDirectImport = async () => {
    if (!mergeResult || !mergeResult.rows.length) return
    setNotification(null)

    try {
      if (mergeType === 'invoices') {
        const payload: ImportInvoiceBatchItem[] = (mergeResult.rows as MergedInvoiceRow[]).map((r) => ({
          vendor_name: r.vendor_name || 'Vendor',
          amount: Number(r.amount) || 0,
          due_date: r.due_date,
          invoice_number: r.invoice_number,
          description: r.description ? `${r.description} (From: ${r.source_file})` : `Imported from ${r.source_file}`,
          status: 'pending',
        }))

        const res = await importInvoicesMutation.mutateAsync(payload)
        const msg = `Directly ingested ${res.imported_count} invoices into the database!`
        setNotification({
          type: 'success',
          message: msg,
          link: { to: '/invoices', text: 'View Invoices' },
        })
        toast.success('Database Ingestion Complete', {
          description: msg,
        })
      } else {
        const payload: ImportLedgerBatchItem[] = (mergeResult.rows as MergedBankLedgerRow[]).map((r) => ({
          transaction_date: r.transaction_date,
          received_amount: Number(r.received_amount) || 0,
          description: r.description ? `${r.description} (From: ${r.source_file})` : `Imported from ${r.source_file}`,
          reference_id: r.reference_id,
        }))

        const res = await importLedgerMutation.mutateAsync(payload)
        const msg = `Directly ingested ${res.imported_count} bank ledger transactions into the database!`
        setNotification({
          type: 'success',
          message: msg,
          link: { to: '/ledger', text: 'View Bank Ledger' },
        })
        toast.success('Database Ingestion Complete', {
          description: msg,
        })
      }
    } catch {
      // Mutation handles error toast
    }
  }

  // Filter rows by search term
  const filteredRows = (mergeResult?.rows || []).filter((row) => {
    if (!searchTerm.trim()) return true
    const term = searchTerm.toLowerCase()
    return Object.values(row).some((val) =>
      String(val).toLowerCase().includes(term)
    )
  })

  const totalPages = Math.ceil(filteredRows.length / pageSize) || 1
  const displayedRows = filteredRows.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  )

  const isImporting = importInvoicesMutation.isPending || importLedgerMutation.isPending

  return (
    <div className="space-y-6">
      <FileMergeHeader
        mergeType={mergeType}
        onMergeTypeChange={(type) => {
          setMergeType(type)
          setMergeResult(null)
        }}
        billingStatus={billingStatus}
      />

      <FileMergeNotification
        notification={notification}
        onDismiss={() => setNotification(null)}
      />

      <FileMergeUploadZone
        mergeType={mergeType}
        files={files}
        onFilesAdded={handleFilesAdded}
        onRemoveFile={removeFile}
        onClearAll={clearAllFiles}
        onMerge={handleMerge}
        isProcessing={mergeFilesMutation.isPending}
      />

      {mergeResult && (
        <div className="space-y-6 animate-in fade-in duration-300">
          <FileMergeSummaryCards result={mergeResult} />
          <FileMergeSourceBreakdown result={mergeResult} />
          <FileMergeActionHub
            mergeType={mergeType}
            onDownloadCSV={handleDownloadCSV}
            onDirectImport={handleDirectImport}
            onReset={clearAllFiles}
            isImporting={isImporting}
          />
          <FileMergePreviewTable
            mergeType={mergeType}
            displayedRows={displayedRows}
            filteredRowsCount={filteredRows.length}
            totalRowsCount={mergeResult.total_rows}
            searchTerm={searchTerm}
            onSearchChange={(term) => {
              setSearchTerm(term)
              setCurrentPage(1)
            }}
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
          />
        </div>
      )}
    </div>
  )
}
export default FileMergePage
