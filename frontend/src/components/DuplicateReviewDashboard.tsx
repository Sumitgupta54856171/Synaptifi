import React, { useEffect, useState, useCallback, useRef } from 'react'
import {
  AlertTriangle,
  Building,
  Calendar,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  X,
  FileCheck2,
  FolderInput,
  CheckSquare,
  XCircle,
  Layers,
  Lock,
} from 'lucide-react'
import {
  fetchTransactionsForReview,
  resolveTransactionReview,
  exportReconciledTransactionsCSV,
  uploadAndCheckTransactionDocument,
  importInvoicesBatch,
  fetchBillingStatus,
  type UploadAndCheckResponse,
} from '../services/api'
import type { TransactionItem, BillingStatusResponse } from '../types'

interface BannerNotice {
  type: 'success' | 'error' | 'warning'
  message: string
}

export function DuplicateReviewDashboard() {
  const [transactions, setTransactions] = useState<TransactionItem[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [billingStatus, setBillingStatus] = useState<BillingStatusResponse | null>(null)
  const [actionInProgressId, setActionInProgressId] = useState<number | null>(null)
  const [exporting, setExporting] = useState<boolean>(false)
  const [importingInvoices, setImportingInvoices] = useState<boolean>(false)
  const [banner, setBanner] = useState<BannerNotice | null>(null)

  // AI Document Upload & Extraction state
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [dragOver, setDragOver] = useState<boolean>(false)
  const [extracting, setExtracting] = useState<boolean>(false)
  const [extractionResult, setExtractionResult] = useState<UploadAndCheckResponse | null>(null)
  const [summaryFilter, setSummaryFilter] = useState<'all' | 'duplicates' | 'unique'>('all')
  const fileInputRef = useRef<HTMLInputElement>(null)

  // ---------------------------------------------------------------------------
  // 1. Fetch Review Queue (GET /api/transactions/review)
  // ---------------------------------------------------------------------------
  const loadReviewQueue = useCallback(async () => {
    setLoading(true)
    try {
      const data = await fetchTransactionsForReview()
      setTransactions(data)
    } catch (err: unknown) {
      setBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to fetch review queue.',
      })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadReviewQueue()
    fetchBillingStatus().then(setBillingStatus).catch(() => {})
  }, [loadReviewQueue])

  // ---------------------------------------------------------------------------
  // 2. AI Document Upload & Duplicate Check (POST /api/transactions/upload-and-check)
  // ---------------------------------------------------------------------------
  const handleFileSelect = (file: File) => {
    const validExtensions = ['.pdf', '.png', '.jpg', '.jpeg', '.csv']
    const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase()
    if (!validExtensions.includes(ext)) {
      setBanner({
        type: 'error',
        message: `Unsupported file type "${ext}". Please upload a PDF, CSV, PNG, or JPG invoice document.`,
      })
      return
    }

    if (file.size > 15 * 1024 * 1024) {
      setBanner({
        type: 'error',
        message: 'File size exceeds 15MB limit. Please upload a smaller document.',
      })
      return
    }

    setSelectedFile(file)
    setExtractionResult(null)
    setBanner(null)
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragOver(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragOver(false)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragOver(false)
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0])
    }
  }

  const handleDocumentExtraction = async () => {
    if (!selectedFile) return

    setExtracting(true)
    setBanner(null)

    try {
      const res = await uploadAndCheckTransactionDocument(selectedFile)
      setExtractionResult(res)
      setSelectedFile(null)

      if (res.has_duplicates) {
        setBanner({
          type: 'warning',
          message: `🚨 In-Document Duplicate Check Complete: ${res.message}`,
        })
      } else {
        setBanner({
          type: 'success',
          message: `✅ In-Document Duplicate Check Complete: ${res.message}`,
        })
      }

      // Automatically reload the review queue to reflect newly flagged transactions
      await loadReviewQueue()
    } catch (err: unknown) {
      setBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'In-document extraction failed.',
      })
    } finally {
      setExtracting(false)
    }
  }

  // ---------------------------------------------------------------------------
  // 3. Decision Handler with Optimistic UI (POST /api/transactions/review/{tx_id})
  // ---------------------------------------------------------------------------
  const handleDecision = async (txId: number, action: 'approve' | 'reject') => {
    setActionInProgressId(txId)
    setBanner(null)

    const previousTransactions = [...transactions]
    const targetItem = transactions.find((t) => t.id === txId)

    // OPTIMISTIC UPDATE: Evict immediately from review view
    setTransactions((prev) => prev.filter((t) => t.id !== txId))

    try {
      await resolveTransactionReview(txId, action)

      setBanner({
        type: 'success',
        message:
          action === 'approve'
            ? `✅ Transaction #${txId} (${targetItem?.vendor_name || 'Vendor'}) marked as verified unique.`
            : `❌ Transaction #${txId} (${targetItem?.vendor_name || 'Vendor'}) confirmed duplicate and rejected.`,
      })
    } catch (err: unknown) {
      setTransactions(previousTransactions)
      setBanner({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : `Failed to process Transaction #${txId}. Changes rolled back.`,
      })
    } finally {
      setActionInProgressId(null)
    }
  }

  // Quick action: Reject all flagged duplicate transactions in queue
  const handleRejectAllDuplicates = async () => {
    if (transactions.length === 0) return
    const ids = transactions.map((t) => t.id)
    setLoading(true)
    setBanner(null)
    try {
      for (const id of ids) {
        await resolveTransactionReview(id, 'reject')
      }
      setTransactions([])
      setBanner({
        type: 'success',
        message: `❌ Successfully rejected and excluded ${ids.length} duplicate invoice(s).`,
      })
    } catch (err: unknown) {
      setBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to reject all duplicates.',
      })
      await loadReviewQueue()
    } finally {
      setLoading(false)
    }
  }

  // Quick action: Approve all transactions in queue as unique
  const handleApproveAllUnique = async () => {
    if (transactions.length === 0) return
    const ids = transactions.map((t) => t.id)
    setLoading(true)
    setBanner(null)
    try {
      for (const id of ids) {
        await resolveTransactionReview(id, 'approve')
      }
      setTransactions([])
      setBanner({
        type: 'success',
        message: `✅ Successfully approved ${ids.length} invoice(s) as unique.`,
      })
    } catch (err: unknown) {
      setBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to approve items.',
      })
      await loadReviewQueue()
    } finally {
      setLoading(false)
    }
  }

  // ---------------------------------------------------------------------------
  // 4. Download Clean CSV in Standard Invoices Format (GET /api/transactions/export-csv)
  // ---------------------------------------------------------------------------
  const handleExportFinalCSV = async () => {
    setExporting(true)
    setBanner(null)
    try {
      const { blob, filename } = await exportReconciledTransactionsCSV()

      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', filename)
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)

      setBanner({
        type: 'success',
        message: 'Clean invoices CSV downloaded successfully! Ready to upload directly to the Invoices page.',
      })
    } catch (err: unknown) {
      setBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to download reconciled invoices CSV.',
      })
    } finally {
      setExporting(false)
    }
  }

  // ---------------------------------------------------------------------------
  // 5. Direct 1-Click Import to Invoices Page (POST /api/invoices/import-batch)
  // ---------------------------------------------------------------------------
  const handleImportDirectlyToInvoices = async () => {
    // Determine which invoices to import:
    // If we just ran extraction, use its verified unique invoices.
    let uniqueItems: Array<{ vendor_name: string; amount: number; due_date?: string; description?: string; invoice_number?: string }> = []

    if (extractionResult && extractionResult.transactions) {
      uniqueItems = extractionResult.transactions
        .filter((t) => t.status === 'auto_reconciled')
        .map((t) => ({
          vendor_name: t.vendor_name,
          amount: t.amount,
          due_date: t.date ? t.date.split('T')[0] : undefined,
          description: t.reason || 'Imported from duplicate review dashboard',
          invoice_number: `INV-${t.id}`,
        }))
    }

    if (uniqueItems.length === 0) {
      setBanner({
        type: 'warning',
        message: 'No unique auto-reconciled invoices available from the latest extraction to import.',
      })
      return
    }

    setImportingInvoices(true)
    setBanner(null)
    try {
      const res = await importInvoicesBatch(uniqueItems)
      setBanner({
        type: 'success',
        message: `🎉 ${res.message} You can now view them directly on the Vendor Invoices page!`,
      })
    } catch (err: unknown) {
      setBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to import invoices to Invoices page.',
      })
    } finally {
      setImportingInvoices(false)
    }
  }

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val)

  const formatDate = (dateStr: string) => {
    if (!dateStr) return 'N/A'
    try {
      // Parse ISO date string (YYYY-MM-DD) cleanly to prevent timezone shifts
      const isoMatch = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})/)
      if (isoMatch) {
        const year = parseInt(isoMatch[1], 10)
        const month = parseInt(isoMatch[2], 10) - 1
        const day = parseInt(isoMatch[3], 10)
        const d = new Date(year, month, day)
        return d.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })
      }
      return new Date(dateStr).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    } catch {
      return String(dateStr)
    }
  }

  const getCategoryBadge = (category?: string | null, confidence?: number | null) => {
    const confPercent = confidence !== null && confidence !== undefined ? `${Math.round(confidence * 100)}%` : ''
    if (category === 'High-Confidence Duplicate') {
      return (
        <span className="px-2.5 py-0.5 text-[10px] font-bold rounded-full bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300 border border-rose-300/40 flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-rose-600 animate-pulse" />
          🔴 High-Confidence {confPercent && `(${confPercent})`}
        </span>
      )
    }
    if (category === 'Likely Duplicate') {
      return (
        <span className="px-2.5 py-0.5 text-[10px] font-bold rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-300/40 flex items-center gap-1">
          🟠 Likely Duplicate {confPercent && `(${confPercent})`}
        </span>
      )
    }
    if (category === 'Potential Duplicate — Human Review' || category === 'Potential Duplicate') {
      return (
        <span className="px-2.5 py-0.5 text-[10px] font-bold rounded-full bg-yellow-100 dark:bg-yellow-950/70 text-yellow-800 dark:text-yellow-300 border border-yellow-300/40 flex items-center gap-1">
          🟡 Potential Duplicate {confPercent && `(${confPercent})`}
        </span>
      )
    }
    return (
      <span className="px-2.5 py-0.5 text-[10px] font-bold rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300/40 flex items-center gap-1">
        🟢 Unique
      </span>
    )
  }

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  // Filter items in extraction summary
  const filteredExtractionTransactions = extractionResult?.transactions.filter((tx) => {
    if (summaryFilter === 'duplicates') return tx.status === 'needs_human_review'
    if (summaryFilter === 'unique') return tx.status === 'auto_reconciled'
    return true
  }) || []

  return (
    <div className="workspace-page w-full max-w-5xl mx-auto p-4 sm:p-6 space-y-6">
      
      {/* ----------------- Header & Primary Actions ----------------- */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div>
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-6 w-6 text-amber-500 shrink-0" />
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              Duplicate Review Dashboard
            </h1>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300/40">
              {transactions.length} Pending Review
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            In-invoice duplicate detection: Checks for duplicates strictly within the uploaded invoice document (exact, fuzzy vendor, and near-amount matching) with zero database lookback.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Refresh Button */}
          <button
            onClick={loadReviewQueue}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-foreground bg-muted/60 hover:bg-muted border border-border rounded-lg transition disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          {/* 1-Click Import to Invoices Page Button */}
          <button
            onClick={handleImportDirectlyToInvoices}
            disabled={importingInvoices || !extractionResult || (extractionResult?.unique_count ?? 0) === 0}
            title="Directly import all verified unique invoices into the Invoices page without manual re-upload"
            className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg shadow-xs transition"
          >
            {importingInvoices ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FolderInput className="h-3.5 w-3.5" />
            )}
            1-Click Import to Invoices
          </button>

          {/* Export Clean CSV Button */}
          <button
            onClick={handleExportFinalCSV}
            disabled={exporting}
            title="Download clean CSV in Invoices page format"
            className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-emerald-950 dark:text-white bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 rounded-lg shadow-xs transition"
          >
            {exporting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            Export Clean Invoices CSV
          </button>
        </div>
      </div>

      {/* Pro & Enterprise Plan Gate Notice */}
      {billingStatus && (billingStatus.current_plan_id === 'trial' || billingStatus.current_plan_id === 'starter') && (
        <div className="p-4 rounded-xl border border-amber-500/40 bg-gradient-to-r from-amber-500/10 via-indigo-500/5 to-transparent flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-amber-500/20 text-amber-500 shrink-0">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-foreground flex items-center gap-2">
                <span>Multi-Agent Duplicate Detection is a Pro & Enterprise Feature</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400 font-semibold">
                  {billingStatus.current_plan_id === 'trial' ? 'Free Trial (Locked)' : 'Starter Plan (Locked)'}
                </span>
              </h4>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                The 3-Day Free Trial includes 50 free invoices for AI reconciliation. Advanced duplicate matching is available on Pro ($49/mo) and Enterprise ($199/mo).
              </p>
            </div>
          </div>
          <a
            href="/billing"
            className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shrink-0 transition-colors"
          >
            Upgrade to Pro ($49/mo)
          </a>
        </div>
      )}

      {/* ----------------- AI Document Upload Zone ----------------- */}
      <div className="bg-card rounded-2xl border border-border shadow-xs overflow-hidden">
        <div className="px-5 py-4 bg-muted/30 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-primary/10 text-primary">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                AI In-Invoice Duplicate Detection
              </h2>
              <p className="text-[11px] text-muted-foreground">
                Drop any PDF, CSV, PNG, or JPG invoice batch. Extracts all invoices and checks for duplicates within the document.
              </p>
            </div>
          </div>
          <span className="hidden sm:inline-flex text-[11px] font-medium px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
            Batch Document Audit
          </span>
        </div>

        <div className="p-5 space-y-4">
          <input
            type="file"
            ref={fileInputRef}
            onChange={(e) => {
              if (e.target.files && e.target.files[0]) {
                handleFileSelect(e.target.files[0])
              }
            }}
            accept=".pdf,.png,.jpg,.jpeg,.csv,image/png,image/jpeg,application/pdf,text/csv"
            className="hidden"
          />

          {!selectedFile && (
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-2 ${
                dragOver
                  ? 'border-primary bg-primary/5 scale-[0.99]'
                  : 'border-border hover:border-primary/50 hover:bg-muted/30'
              }`}
            >
              <div className="p-3 rounded-full bg-primary/10 text-primary mb-1">
                <UploadCloud className="h-6 w-6" />
              </div>
              <div className="text-sm font-medium text-foreground">
                Click to browse or drag & drop invoice document (PDF, CSV, PNG, JPG)
              </div>
              <p className="text-xs text-muted-foreground">
                Evaluates intra-document duplicates: catches double scans, fuzzy vendor variants, and near-amount anomalies.
              </p>
            </div>
          )}

          {selectedFile && (
            <div className="p-4 bg-muted/40 rounded-xl border border-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-lg bg-background border border-border text-primary shrink-0">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-foreground truncate max-w-xs sm:max-w-md">
                    {selectedFile.name}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {formatFileSize(selectedFile.size)} • Ready for AI In-Document Extraction
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFile(null)
                    if (fileInputRef.current) fileInputRef.current.value = ''
                  }}
                  disabled={extracting}
                  className="px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg transition disabled:opacity-50"
                >
                  <X className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={handleDocumentExtraction}
                  disabled={extracting}
                  className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold text-primary-foreground bg-primary hover:bg-primary/90 rounded-lg shadow-xs transition disabled:opacity-50"
                >
                  {extracting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Extracting & Checking Duplicates...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Extract & Detect Duplicates</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Progress state */}
          {extracting && (
            <div className="p-3.5 bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200/80 dark:border-blue-800/40 rounded-xl text-xs text-blue-900 dark:text-blue-300 space-y-1.5 animate-pulse">
              <div className="flex items-center gap-2 font-semibold">
                <Loader2 className="h-4 w-4 animate-spin text-blue-600 dark:text-blue-400 shrink-0" />
                <span>AI In-Document Deduplication Running:</span>
              </div>
              <ul className="text-[11px] text-blue-800 dark:text-blue-300/80 list-disc list-inside pl-1 space-y-0.5">
                <li>Extracting invoices across document pages / CSV rows...</li>
                <li>Executing intra-document fuzzy vendor normalization (e.g. AWS vs Amazon)...</li>
                <li>Evaluating exact duplicates, duplicate invoice numbers, and near-amount tolerances...</li>
              </ul>
            </div>
          )}

          {/* AI Extraction Summary Banner */}
          {extractionResult && (
            <div className="p-4 bg-muted/50 rounded-xl border border-border space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/60 pb-3">
                <div className="flex items-center gap-2">
                  <FileCheck2 className="h-4 w-4 text-primary" />
                  <span className="text-xs font-bold text-foreground">
                    Document Results: {extractionResult.filename}
                  </span>
                  {extractionResult.overall_duplicate_risk && (
                    <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full border ${
                      extractionResult.overall_duplicate_risk === 'High'
                        ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-300/40'
                        : extractionResult.overall_duplicate_risk === 'Medium'
                        ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-300/40'
                        : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300/40'
                    }`}>
                      Risk: {extractionResult.overall_duplicate_risk}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {/* Summary Filter Tabs */}
                  <div className="flex items-center bg-background rounded-lg border border-border p-0.5 text-xs">
                    <button
                      onClick={() => setSummaryFilter('all')}
                      className={`px-2.5 py-1 rounded text-[11px] font-medium transition ${
                        summaryFilter === 'all'
                          ? 'bg-muted text-foreground font-bold'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      All ({extractionResult.total_extracted})
                    </button>
                    <button
                      onClick={() => setSummaryFilter('duplicates')}
                      className={`px-2.5 py-1 rounded text-[11px] font-medium transition flex items-center gap-1 ${
                        summaryFilter === 'duplicates'
                          ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-bold'
                          : 'text-amber-600 dark:text-amber-400 hover:text-foreground'
                      }`}
                    >
                      🚨 Duplicates ({extractionResult.duplicate_count})
                    </button>
                    <button
                      onClick={() => setSummaryFilter('unique')}
                      className={`px-2.5 py-1 rounded text-[11px] font-medium transition flex items-center gap-1 ${
                        summaryFilter === 'unique'
                          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold'
                          : 'text-emerald-600 dark:text-emerald-400 hover:text-foreground'
                      }`}
                    >
                      ✅ Unique ({extractionResult.unique_count})
                    </button>
                  </div>

                  {/* 1-Click Import Button directly in summary */}
                  {extractionResult.unique_count > 0 && (
                    <button
                      onClick={handleImportDirectlyToInvoices}
                      disabled={importingInvoices}
                      className="flex items-center gap-1 px-3 py-1 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-md transition shadow-xs disabled:opacity-50"
                    >
                      {importingInvoices ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <FolderInput className="h-3 w-3" />
                      )}
                      Import {extractionResult.unique_count} to Invoices
                    </button>
                  )}
                </div>
              </div>

              {/* Step 8 Document KPI Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <div className="p-2 bg-background rounded-lg border border-border text-center">
                  <span className="text-[10px] uppercase font-bold text-muted-foreground block">Analyzed</span>
                  <span className="text-sm font-extrabold text-foreground">{extractionResult.total_invoices_analyzed || extractionResult.total_extracted}</span>
                </div>
                <div className="p-2 bg-rose-50/70 dark:bg-rose-950/30 rounded-lg border border-rose-200 dark:border-rose-900/40 text-center">
                  <span className="text-[10px] uppercase font-bold text-rose-700 dark:text-rose-400 block">🔴 High Conf</span>
                  <span className="text-sm font-extrabold text-rose-700 dark:text-rose-300">{extractionResult.high_confidence_duplicates || 0}</span>
                </div>
                <div className="p-2 bg-amber-50/70 dark:bg-amber-950/30 rounded-lg border border-amber-200 dark:border-amber-900/40 text-center">
                  <span className="text-[10px] uppercase font-bold text-amber-700 dark:text-amber-400 block">🟠 Likely</span>
                  <span className="text-sm font-extrabold text-amber-700 dark:text-amber-300">{extractionResult.likely_duplicates || 0}</span>
                </div>
                <div className="p-2 bg-yellow-50/70 dark:bg-yellow-950/30 rounded-lg border border-yellow-200 dark:border-yellow-900/40 text-center">
                  <span className="text-[10px] uppercase font-bold text-yellow-700 dark:text-yellow-400 block">🟡 Potential</span>
                  <span className="text-sm font-extrabold text-yellow-700 dark:text-yellow-300">{extractionResult.potential_duplicates || 0}</span>
                </div>
                <div className="p-2 bg-emerald-50/70 dark:bg-emerald-950/30 rounded-lg border border-emerald-200 dark:border-emerald-900/40 text-center">
                  <span className="text-[10px] uppercase font-bold text-emerald-700 dark:text-emerald-400 block">🟢 Unique</span>
                  <span className="text-sm font-extrabold text-emerald-700 dark:text-emerald-300">{extractionResult.unique_invoices || extractionResult.unique_count}</span>
                </div>
              </div>

              {/* Step 7: Duplicate Groups Showcase */}
              {extractionResult.duplicate_groups && extractionResult.duplicate_groups.length > 0 && (
                <div className="space-y-2.5 pt-1">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                    <Layers className="h-3.5 w-3.5 text-amber-500" />
                    Identified Duplicate Groups ({extractionResult.duplicate_groups.length})
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {extractionResult.duplicate_groups.map((grp) => (
                      <div
                        key={grp.group_id}
                        className="p-3 bg-card rounded-xl border border-amber-300/60 dark:border-amber-900/50 shadow-xs space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-xs text-foreground flex items-center gap-1.5">
                            <ShieldAlert className="h-3.5 w-3.5 text-amber-500" />
                            {grp.group_name}: {grp.vendor_name}
                          </span>
                          {getCategoryBadge(grp.category, grp.confidence_score)}
                        </div>

                        <div className="space-y-1 bg-muted/40 rounded-lg p-2 text-xs">
                          {grp.invoices.map((inv, idx) => (
                            <div key={idx} className="flex items-center justify-between text-[11px] font-medium">
                              <span className="flex items-center gap-2">
                                <span className="font-mono bg-background px-1.5 py-0.5 rounded border border-border text-[10px]">
                                  {inv.page_number ? `P.${inv.page_number}` : 'N/A'}
                                </span>
                                <span className="font-mono text-muted-foreground">{inv.invoice_number}</span>
                              </span>
                              <span className="font-extrabold text-foreground">{formatCurrency(inv.amount)}</span>
                              <span className="text-muted-foreground">{formatDate(inv.date)}</span>
                            </div>
                          ))}
                        </div>

                        {grp.matching_fields && grp.matching_fields.length > 0 && (
                          <div className="flex items-center gap-1 flex-wrap text-[10px]">
                            <span className="text-muted-foreground">Matching:</span>
                            {grp.matching_fields.map((f, i) => (
                              <span key={i} className="px-1.5 py-0.5 bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 rounded font-mono text-[10px]">
                                {f}
                              </span>
                            ))}
                          </div>
                        )}

                        <p className="text-[11px] text-muted-foreground leading-relaxed">
                          {grp.reason}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Items List */}
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {filteredExtractionTransactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="p-3 bg-card rounded-lg border border-border/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="font-mono text-muted-foreground text-[11px]">
                        {tx.page_number ? `P.${tx.page_number}` : `#${tx.id}`}
                      </span>
                      {tx.invoice_number && (
                        <span className="font-mono px-1.5 py-0.5 bg-muted rounded text-[10px]">
                          {tx.invoice_number}
                        </span>
                      )}
                      <span className="font-bold text-foreground">{tx.vendor_name}</span>
                      <span className="font-extrabold text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(tx.amount)}
                      </span>
                      <span className="text-muted-foreground">{formatDate(tx.date)}</span>
                      {tx.duplicate_group_name && (
                        <span className="text-[10px] px-1.5 py-0.5 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 rounded border border-amber-300/30">
                          {tx.duplicate_group_name}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {tx.status === 'needs_human_review' ? (
                        getCategoryBadge(tx.category || 'Likely Duplicate', tx.confidence_score)
                      ) : (
                        getCategoryBadge('Unique', 1.0)
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ----------------- Notification Banner ----------------- */}
      {banner && (
        <div
          className={`p-3 rounded-xl border text-xs flex items-center justify-between transition ${
            banner.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
              : banner.type === 'warning'
              ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            ) : banner.type === 'warning' ? (
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
            )}
            <span className="font-medium">{banner.message}</span>
          </div>
          <button
            onClick={() => setBanner(null)}
            className="text-muted-foreground hover:text-foreground ml-4"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* ----------------- Human Review Queue ----------------- */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-amber-500" />
              Invoices Awaiting Human Review
            </h2>
            <p className="text-xs text-muted-foreground">
              {transactions.length} items flagged as potential duplicate payments within uploaded documents.
            </p>
          </div>

          {transactions.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                onClick={handleRejectAllDuplicates}
                disabled={loading}
                className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 border border-rose-300 dark:border-rose-800 rounded-lg transition disabled:opacity-50"
              >
                <XCircle className="h-3.5 w-3.5" />
                Reject All Duplicates
              </button>
              <button
                onClick={handleApproveAllUnique}
                disabled={loading}
                className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 border border-emerald-300 dark:border-emerald-800 rounded-lg transition disabled:opacity-50"
              >
                <CheckSquare className="h-3.5 w-3.5" />
                Approve All as Unique
              </button>
            </div>
          )}
        </div>

        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center text-muted-foreground text-xs">
            <Loader2 className="h-8 w-8 animate-spin text-primary mb-2" />
            <span>Loading transactions awaiting human review...</span>
          </div>
        ) : transactions.length === 0 ? (
          <div className="py-16 text-center bg-card rounded-2xl border border-dashed border-border">
            <ShieldCheck className="h-10 w-10 text-emerald-500 mx-auto mb-2" />
            <h3 className="text-sm font-semibold text-foreground">
              No Duplicate Reviews Pending
            </h3>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto mt-1">
              All flagged items have been reconciled. Upload an invoice document above or click <strong>Export Clean Invoices CSV</strong> to download your verified records.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {transactions.map((tx) => (
              <div
                key={tx.id}
                className="p-5 bg-card rounded-xl border border-border shadow-xs hover:border-amber-400/60 dark:hover:border-amber-600/50 transition flex flex-col gap-4"
              >
                {/* Core Attributes & Action Buttons */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    <span className="font-mono font-bold text-muted-foreground bg-muted px-2 py-1 rounded">
                      #INV-{tx.id}
                    </span>

                    <div>
                      <span className="text-[10px] uppercase font-bold text-muted-foreground block">
                        Vendor
                      </span>
                      <span className="text-sm font-bold text-foreground flex items-center gap-1.5">
                        <Building className="h-4 w-4 text-muted-foreground" />
                        {tx.vendor_name}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-bold text-muted-foreground block">
                        Amount
                      </span>
                      <span className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(tx.amount)}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-bold text-muted-foreground block">
                        Date
                      </span>
                      <span className="text-xs font-medium text-foreground flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                        {formatDate(tx.date)}
                      </span>
                    </div>

                    {tx.confidence_score !== null && tx.confidence_score !== undefined && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-400 border border-amber-300/40">
                        {Math.round(tx.confidence_score * 100)}% Duplicate Probability
                      </span>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => handleDecision(tx.id, 'approve')}
                      disabled={actionInProgressId === tx.id}
                      title="Confirm this invoice is legitimate and keep"
                      className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-300 dark:border-emerald-800 rounded-lg transition disabled:opacity-50"
                    >
                      {actionInProgressId === tx.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <span>✅</span>
                      )}
                      Approve (Not a Duplicate)
                    </button>

                    <button
                      onClick={() => handleDecision(tx.id, 'reject')}
                      disabled={actionInProgressId === tx.id}
                      title="Reject this duplicate to prevent double payment"
                      className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 border border-rose-300 dark:border-rose-800 rounded-lg transition disabled:opacity-50"
                    >
                      {actionInProgressId === tx.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <span>❌</span>
                      )}
                      Mark as Duplicate (Reject)
                    </button>
                  </div>
                </div>

                {/* AI-Generated Reason */}
                <div className="p-3 bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/40 rounded-lg text-xs text-amber-900 dark:text-amber-300 flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <span className="font-bold">AI Flagged Reason: </span>
                    <span className="leading-relaxed">{tx.reason || 'Flagged for potential duplicate billing.'}</span>
                  </div>
                </div>

              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
