import React, { useState, useRef } from 'react'
import { Link } from 'react-router-dom'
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
import { toast } from '@/components/ui/sonner'
import {
  Files,
  FileSpreadsheet,
  Download,
  Database,
  UploadCloud,
  X,
  Plus,
  CheckCircle2,
  AlertCircle,
  Loader2,
  FileText,
  Landmark,
  ArrowRight,
  Search,
  RotateCcw,
  Sparkles,
  Lock,
} from 'lucide-react'
import {
  mergeFiles,
  importInvoicesBatch,
  importLedgerBatch,
  fetchBillingStatus,
} from '../services/api'
import type {
  MergeProcessResponse,
  MergedInvoiceRow,
  MergedBankLedgerRow,
  ImportInvoiceBatchItem,
  ImportLedgerBatchItem,
  BillingStatusResponse,
} from '../types'

export function FileMergePage() {
  const [mergeType, setMergeType] = useState<'invoices' | 'bank_ledger'>('invoices')
  const [files, setFiles] = useState<File[]>([])
  const [billingStatus, setBillingStatus] = useState<BillingStatusResponse | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [isImporting, setIsImporting] = useState(false)
  const [mergeResult, setMergeResult] = useState<MergeProcessResponse | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize] = useState(15)
  const [notification, setNotification] = useState<{
    type: 'success' | 'error' | 'info'
    message: string
    link?: { to: string; text: string }
  } | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    fetchBillingStatus().then(setBillingStatus).catch(() => {})
  }, [])

  // Format currency
  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val)

  // Format bytes
  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`
  }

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
      // Avoid duplicate filenames in file list
      const prevNames = new Set(prev.map((p) => p.name))
      const deduplicated = incoming.filter((f) => !prevNames.has(f.name))
      return [...prev, ...deduplicated]
    })
    setNotification(null)
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFilesAdded(e.dataTransfer.files)
    }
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
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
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

    setIsProcessing(true)
    setNotification(null)

    try {
      const result = await mergeFiles(files, mergeType)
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
    } catch (err: any) {
      const errMsg = err?.message || 'Failed to merge files. Please verify file formats.'
      setNotification({
        type: 'error',
        message: errMsg,
      })
      toast.error('Merge Failed', {
        description: errMsg,
      })
    } finally {
      setIsProcessing(false)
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

    setIsImporting(true)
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

        const res = await importInvoicesBatch(payload)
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

        const res = await importLedgerBatch(payload)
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
    } catch (err: any) {
      const errMsg = err?.message || 'Database batch import failed.'
      setNotification({
        type: 'error',
        message: errMsg,
      })
      toast.error('Import Error', {
        description: errMsg,
      })
    } finally {
      setIsImporting(false)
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

  // Pagination slice
  const totalPages = Math.ceil(filteredRows.length / pageSize) || 1
  const displayedRows = filteredRows.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  )

  return (
    <div className="space-y-6">
      {/* Top Banner Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-border/40 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-xl bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Files className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
                File Merge & Consolidation
                <Badge variant="outline" className="bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800">
                  Universal Combiner
                </Badge>
              </h1>
              <p className="text-sm text-muted-foreground">
                Combine 2 or more invoice files or bank statements into a single, standardized CSV or direct database upload.
              </p>
            </div>
          </div>
        </div>

        {/* Pro Plan Feature Gate Notice */}
        {billingStatus && (billingStatus.current_plan_id === 'trial' || billingStatus.current_plan_id === 'starter') && (
          <div className="p-4 rounded-xl border border-amber-500/40 bg-gradient-to-r from-amber-500/10 via-indigo-500/5 to-transparent flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-amber-500/20 text-amber-500 shrink-0">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-foreground flex items-center gap-2">
                  <span>Multi-File Ingestion & Merging is a Pro & Enterprise Feature</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400 font-semibold">
                    {billingStatus.current_plan_id === 'trial' ? 'Free Trial (Locked)' : 'Starter Plan (Locked)'}
                  </span>
                </h4>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  The Free Trial is dedicated to 50 free invoices for AI reconciliation. Multi-file dataset consolidation requires a Pro ($49/mo) or Enterprise subscription.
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

        {/* Mode Selector Buttons */}
        <div className="flex items-center gap-1.5 p-1 bg-muted rounded-xl border border-border/60">
          <button
            type="button"
            onClick={() => {
              setMergeType('invoices')
              setMergeResult(null)
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
              mergeType === 'invoices'
                ? 'bg-background text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            Merge Invoices
          </button>
          <button
            type="button"
            onClick={() => {
              setMergeType('bank_ledger')
              setMergeResult(null)
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
              mergeType === 'bank_ledger'
                ? 'bg-background text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Landmark className="h-3.5 w-3.5" />
            Merge Bank Ledger
          </button>
        </div>
      </div>

      {/* Notification Banner */}
      {notification && (
        <div
          className={`flex items-start justify-between p-4 rounded-xl border text-sm transition-all ${
            notification.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : notification.type === 'error'
              ? 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
              : 'bg-blue-500/10 border-blue-500/30 text-blue-700 dark:text-blue-300'
          }`}
        >
          <div className="flex items-center gap-3">
            {notification.type === 'success' ? (
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="h-5 w-5 shrink-0 text-rose-600" />
            )}
            <div>
              <p className="font-medium">{notification.message}</p>
              {notification.link && (
                <Link
                  to={notification.link.to}
                  className="inline-flex items-center gap-1 font-semibold underline mt-1 hover:opacity-80"
                >
                  {notification.link.text} <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="p-1 rounded-md hover:bg-black/5 dark:hover:bg-white/5"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Upload Zone Card */}
      <Card className="border-border/60 shadow-xs">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold flex items-center justify-between">
            <span className="flex items-center gap-2">
              <UploadCloud className="h-4 w-4 text-primary" />
              Upload Source Files (2 or more required)
            </span>
            <span className="text-xs font-normal text-muted-foreground">
              Supports CSV, TSV, TXT, and PDF
            </span>
          </CardTitle>
          <CardDescription>
            {mergeType === 'invoices'
              ? 'Select multiple invoice files with varying column headers. The AI engine will align Vendor Name, Amount, Due Date, and Invoice Numbers.'
              : 'Select multiple bank statement files. The AI engine will harmonize Transaction Date, Received Amount, Description, and Reference IDs.'}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Drag and Drop Zone */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer border-2 border-dashed rounded-2xl p-8 text-center transition-all ${
              isDragging
                ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/20'
                : 'border-muted-foreground/25 hover:border-primary/50 hover:bg-muted/30'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".csv,.tsv,.txt,.pdf"
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  handleFilesAdded(e.target.files)
                }
              }}
            />
            <div className="flex flex-col items-center justify-center gap-3">
              <div className="h-12 w-12 rounded-full bg-primary/10 text-primary flex items-center justify-center shadow-xs">
                <UploadCloud className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">
                  Drop your files here, or <span className="text-primary underline">browse</span>
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Upload 2 or more files to combine into a single consolidated CSV file
                </p>
              </div>
            </div>
          </div>

          {/* Selected Files Chip Grid */}
          {files.length > 0 && (
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Selected Files ({files.length})
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Plus className="h-3 w-3 mr-1" />
                    Add More Files
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs text-rose-500 hover:text-rose-600"
                    onClick={clearAllFiles}
                  >
                    Clear All
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {files.map((file, idx) => {
                  const ext = file.name.substring(file.name.lastIndexOf('.')).toUpperCase().replace('.', '')
                  return (
                    <div
                      key={`${file.name}-${idx}`}
                      className="flex items-center justify-between p-2.5 bg-muted/60 border border-border/60 rounded-xl text-xs group hover:border-primary/40 transition"
                    >
                      <div className="flex items-center gap-2 min-w-0 pr-2">
                        <Badge variant="secondary" className="font-mono text-[10px] px-1.5 py-0 shrink-0">
                          {ext}
                        </Badge>
                        <div className="truncate">
                          <p className="font-medium text-foreground truncate">{file.name}</p>
                          <p className="text-[10px] text-muted-foreground">{formatBytes(file.size)}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          removeFile(idx)
                        }}
                        className="text-muted-foreground hover:text-rose-500 p-1 rounded-md transition"
                        title="Remove file"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )
                })}
              </div>

              {/* Merge Button Action Bar */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-border/40">
                <div className="text-xs text-muted-foreground">
                  {files.length < 2 ? (
                    <span className="text-amber-500 font-medium flex items-center gap-1">
                      <AlertCircle className="h-3.5 w-3.5" />
                      Add at least {2 - files.length} more file(s) to merge.
                    </span>
                  ) : (
                    <span className="text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Ready to merge {files.length} files as {mergeType === 'invoices' ? 'Invoices' : 'Bank Ledger'}.
                    </span>
                  )}
                </div>

                <Button
                  type="button"
                  disabled={files.length < 2 || isProcessing}
                  onClick={handleMerge}
                  className="w-full sm:w-auto font-semibold shadow-xs"
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Merging & Standardizing...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4 mr-2" />
                      Merge & Consolidate Files
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Merged Results Section */}
      {mergeResult && (
        <div className="space-y-6 animate-in fade-in duration-300">
          {/* Summary Stats Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="border-border/60 bg-gradient-to-br from-indigo-500/5 to-transparent">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Files Merged
                  </p>
                  <Files className="h-4 w-4 text-indigo-500" />
                </div>
                <p className="text-2xl font-bold mt-2 text-foreground">
                  {mergeResult.total_files}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Source documents combined
                </p>
              </CardContent>
            </Card>

            <Card className="border-border/60 bg-gradient-to-br from-blue-500/5 to-transparent">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Total Records
                  </p>
                  <FileSpreadsheet className="h-4 w-4 text-blue-500" />
                </div>
                <p className="text-2xl font-bold mt-2 text-foreground">
                  {mergeResult.total_rows.toLocaleString()}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Standardized clean rows
                </p>
              </CardContent>
            </Card>

            <Card className="border-border/60 bg-gradient-to-br from-emerald-500/5 to-transparent">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Combined Amount
                  </p>
                  <Landmark className="h-4 w-4 text-emerald-500" />
                </div>
                <p className="text-2xl font-bold mt-2 text-emerald-600 dark:text-emerald-400">
                  {formatCurrency(mergeResult.total_amount)}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Total financial value
                </p>
              </CardContent>
            </Card>

            <Card className="border-border/60 bg-gradient-to-br from-amber-500/5 to-transparent">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Average / Record
                  </p>
                  <Sparkles className="h-4 w-4 text-amber-500" />
                </div>
                <p className="text-2xl font-bold mt-2 text-foreground">
                  {formatCurrency(
                    mergeResult.total_rows > 0
                      ? mergeResult.total_amount / mergeResult.total_rows
                      : 0
                  )}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Weighted average amount
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Per-File Contribution Summary */}
          <Card className="border-border/60">
            <CardHeader className="py-3 px-5 border-b border-border/40">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Files className="h-4 w-4 text-primary" />
                Source File Breakdown
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {mergeResult.files_summary.map((summary, idx) => (
                  <div
                    key={idx}
                    className="p-3 bg-muted/40 rounded-xl border border-border/50 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <p className="font-semibold text-foreground truncate pr-2" title={summary.filename}>
                        {summary.filename}
                      </p>
                      <Badge variant="outline" className="text-[10px] py-0 px-1 font-mono">
                        {summary.row_count} rows
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between text-muted-foreground">
                      <span>Amount:</span>
                      <span className="font-semibold text-foreground">
                        {formatCurrency(summary.amount_sum)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-muted-foreground text-[10px]">
                      <span>Size: {formatBytes(summary.file_size)}</span>
                      <span>
                        {mergeResult.total_amount > 0
                          ? `${((summary.amount_sum / mergeResult.total_amount) * 100).toFixed(1)}%`
                          : '0%'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Action Hub: Download CSV + Direct DB Import */}
          <Card className="border-border/60 bg-muted/20">
            <CardContent className="p-4 flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="space-y-0.5">
                <h3 className="text-sm font-semibold text-foreground">
                  Ready to Export or Ingest
                </h3>
                <p className="text-xs text-muted-foreground">
                  Download the clean consolidated CSV to your computer, or import all records directly into the financial ledger.
                </p>
              </div>

              <div className="flex items-center gap-2.5 w-full md:w-auto">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleDownloadCSV}
                  className="flex-1 md:flex-initial text-xs font-semibold"
                >
                  <Download className="h-3.5 w-3.5 mr-1.5 text-blue-500" />
                  Download Merged CSV
                </Button>

                <Button
                  type="button"
                  onClick={handleDirectImport}
                  disabled={isImporting}
                  className="flex-1 md:flex-initial text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
                >
                  {isImporting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                      Importing...
                    </>
                  ) : (
                    <>
                      <Database className="h-3.5 w-3.5 mr-1.5" />
                      {mergeType === 'invoices'
                        ? 'Direct Import to Invoices'
                        : 'Direct Import to Bank Ledger'}
                    </>
                  )}
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={clearAllFiles}
                  className="text-xs text-muted-foreground hover:text-foreground"
                  title="Merge a new set of files"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Standardized Records Table Card */}
          <Card className="border-border/60 shadow-xs">
            <CardHeader className="py-3 px-5 border-b border-border/40">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <FileSpreadsheet className="h-4 w-4 text-primary" />
                  Consolidated Records Preview ({filteredRows.length} of {mergeResult.total_rows})
                </CardTitle>

                {/* Table Search Input */}
                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    placeholder="Search records or file..."
                    value={searchTerm}
                    onChange={(e) => {
                      setSearchTerm(e.target.value)
                      setCurrentPage(1)
                    }}
                    className="h-8 pl-8 text-xs bg-background"
                  />
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-muted/40 text-xs">
                    <TableRow>
                      <TableHead className="w-12 text-center">#</TableHead>
                      {mergeType === 'invoices' ? (
                        <>
                          <TableHead>Vendor Name</TableHead>
                          <TableHead className="text-right">Amount</TableHead>
                          <TableHead>Due Date</TableHead>
                          <TableHead>Invoice #</TableHead>
                          <TableHead>Description</TableHead>
                          <TableHead>Source File</TableHead>
                        </>
                      ) : (
                        <>
                          <TableHead>Transaction Date</TableHead>
                          <TableHead className="text-right">Received Amount</TableHead>
                          <TableHead>Description</TableHead>
                          <TableHead>Reference ID</TableHead>
                          <TableHead>Source File</TableHead>
                        </>
                      )}
                    </TableRow>
                  </TableHeader>
                  <TableBody className="text-xs">
                    {displayedRows.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="h-32 text-center text-muted-foreground">
                          No matching records found.
                        </TableCell>
                      </TableRow>
                    ) : (
                      displayedRows.map((row: any, idx: number) => {
                        const globalIdx = (currentPage - 1) * pageSize + idx + 1
                        return (
                          <TableRow key={idx} className="hover:bg-muted/30">
                            <TableCell className="text-center font-mono text-muted-foreground text-[11px]">
                              {globalIdx}
                            </TableCell>

                            {mergeType === 'invoices' ? (
                              <>
                                <TableCell className="font-semibold text-foreground">
                                  {row.vendor_name || 'Vendor'}
                                </TableCell>
                                <TableCell className="text-right font-mono font-medium text-emerald-600 dark:text-emerald-400">
                                  {formatCurrency(Number(row.amount) || 0)}
                                </TableCell>
                                <TableCell className="font-mono text-muted-foreground">
                                  {row.due_date || '-'}
                                </TableCell>
                                <TableCell className="font-mono text-[11px]">
                                  {row.invoice_number ? (
                                    <Badge variant="outline" className="font-mono text-[10px] px-1 py-0">
                                      {row.invoice_number}
                                    </Badge>
                                  ) : (
                                    <span className="text-muted-foreground">-</span>
                                  )}
                                </TableCell>
                                <TableCell className="max-w-[200px] truncate text-muted-foreground" title={row.description}>
                                  {row.description || '-'}
                                </TableCell>
                                <TableCell>
                                  <Badge variant="secondary" className="text-[10px] font-normal truncate max-w-[140px]" title={row.source_file}>
                                    {row.source_file}
                                  </Badge>
                                </TableCell>
                              </>
                            ) : (
                              <>
                                <TableCell className="font-mono text-foreground">
                                  {row.transaction_date || '-'}
                                </TableCell>
                                <TableCell className="text-right font-mono font-medium text-emerald-600 dark:text-emerald-400">
                                  {formatCurrency(Number(row.received_amount) || 0)}
                                </TableCell>
                                <TableCell className="max-w-[260px] truncate text-foreground font-medium" title={row.description}>
                                  {row.description || 'Bank Transaction'}
                                </TableCell>
                                <TableCell className="font-mono text-[11px]">
                                  {row.reference_id ? (
                                    <Badge variant="outline" className="font-mono text-[10px] px-1 py-0">
                                      {row.reference_id}
                                    </Badge>
                                  ) : (
                                    <span className="text-muted-foreground">-</span>
                                  )}
                                </TableCell>
                                <TableCell>
                                  <Badge variant="secondary" className="text-[10px] font-normal truncate max-w-[140px]" title={row.source_file}>
                                    {row.source_file}
                                  </Badge>
                                </TableCell>
                              </>
                            )}
                          </TableRow>
                        )
                      })
                    )}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination Controls */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between px-5 py-3 border-t border-border/40 text-xs text-muted-foreground">
                  <div>
                    Page {currentPage} of {totalPages} ({filteredRows.length} total rows)
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={currentPage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      className="h-7 text-xs"
                    >
                      Previous
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={currentPage >= totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      className="h-7 text-xs"
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
