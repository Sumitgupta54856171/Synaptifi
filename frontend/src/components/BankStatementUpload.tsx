import { useState, useRef, useEffect } from 'react'
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  UploadCloud,
  FileSpreadsheet,
  Loader2,
  CheckCircle2,
  AlertCircle,
  X,
  Sparkles,
  Landmark,
} from 'lucide-react'
import { uploadBankStatementFile, getTaskStatus } from '../services/api'
import type { TaskStatusResponse } from '../types'
import { toast } from 'sonner'

interface BankStatementUploadProps {
  onUploadSuccess: () => void
}

export function BankStatementUpload({ onUploadSuccess }: BankStatementUploadProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null)
  const [taskState, setTaskState] = useState<TaskStatusResponse | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const pollingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const pollCountRef = useRef<number>(0)
  const consecutiveErrorsRef = useRef<number>(0)

  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current)
        pollingIntervalRef.current = null
      }
    }
  }, [])

  // Poll task status every 2 seconds until terminal state with 80s safety timeout
  const startPolling = (taskId: string) => {
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current)
      pollingIntervalRef.current = null
    }
    pollCountRef.current = 0
    consecutiveErrorsRef.current = 0

    pollingIntervalRef.current = setInterval(async () => {
      pollCountRef.current += 1
      if (pollCountRef.current > 40) {
        // 80 seconds timeout reached
        if (pollingIntervalRef.current) {
          clearInterval(pollingIntervalRef.current)
          pollingIntervalRef.current = null
        }
        setUploading(false)
        const msg = 'Extraction timed out. The document may still be processing in the background.'
        setErrorMessage(msg)
        toast.warning('Extraction Processing in Background', { description: msg })
        try {
          onUploadSuccess()
        } catch {}
        return
      }

      try {
        const status = await getTaskStatus(taskId)
        consecutiveErrorsRef.current = 0

        if (status.status === 'SUCCESS') {
          if (pollingIntervalRef.current) {
            clearInterval(pollingIntervalRef.current)
            pollingIntervalRef.current = null
          }
          setUploading(false)
          setTaskState({
            ...status,
            result: status.result || {
              total_extracted: 0,
              transactions: [],
            },
          })
          toast.success('Statement Processed Successfully', {
            description: status.message || 'Transactions extracted and added to bank ledger.',
          })
          // Trigger parent ledger list refresh
          try {
            onUploadSuccess()
          } catch (e) {
            console.error('Error refreshing ledger on upload success:', e)
          }
        } else if (status.status === 'FAILURE') {
          if (pollingIntervalRef.current) {
            clearInterval(pollingIntervalRef.current)
            pollingIntervalRef.current = null
          }
          setUploading(false)
          setTaskState(status)
          const errText = status.error || 'AI Statement Extraction task failed.'
          setErrorMessage(errText)
          toast.error('AI Statement Extraction Failed', { description: errText })
        } else {
          setTaskState(status)
        }
      } catch (err: unknown) {
        consecutiveErrorsRef.current += 1
        console.error('Polling error:', err)
        if (consecutiveErrorsRef.current >= 4) {
          if (pollingIntervalRef.current) {
            clearInterval(pollingIntervalRef.current)
            pollingIntervalRef.current = null
          }
          setUploading(false)
          const errMsg = err instanceof Error ? err.message : 'Unable to check statement extraction status.'
          setErrorMessage(errMsg)
          toast.error('Polling Stopped', { description: errMsg })
          try {
            onUploadSuccess()
          } catch {}
        }
      }
    }, 2000)
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      validateAndSetFile(e.target.files[0])
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0])
    }
  }

  const validateAndSetFile = (file: File) => {
    setErrorMessage(null)
    setTaskState(null)
    const validExtensions = ['.pdf', '.csv', '.png', '.jpg', '.jpeg']
    const ext = '.' + file.name.split('.').pop()?.toLowerCase()
    if (!validExtensions.includes(ext)) {
      const err = 'Please select a valid PDF, CSV, PNG, or JPG bank statement.'
      setErrorMessage(err)
      toast.error('Unsupported File Type', { description: err })
      return
    }
    if (file.size > 15 * 1024 * 1024) {
      const err = 'File size exceeds 15MB limit.'
      setErrorMessage(err)
      toast.error('File Too Large', { description: err })
      return
    }
    setSelectedFile(file)
    toast.info('Statement Selected', {
      description: `${file.name} ready for asynchronous AI extraction.`,
    })
  }

  const handleUploadAndExtract = async () => {
    if (!selectedFile) return
    setUploading(true)
    setErrorMessage(null)
    setTaskState(null)

    try {
      const response = await uploadBankStatementFile(selectedFile)
      setActiveTaskId(response.task_id)
      setTaskState({
        task_id: response.task_id,
        status: 'PENDING',
        message: 'Bank statement queued. Extracting deposits & transactions with AI...',
      })
      toast.info('Statement Queued', {
        description: `"${selectedFile.name}" dispatched to extraction pipeline.`,
      })
      // Start polling status every 2 seconds
      startPolling(response.task_id)
    } catch (err: unknown) {
      setUploading(false)
      const errStr = err instanceof Error ? err.message : 'Upload failed.'
      setErrorMessage(errStr)
      toast.error('Statement Upload Failed', { description: errStr })
    }
  }

  const resetUpload = () => {
    if (pollingIntervalRef.current) clearInterval(pollingIntervalRef.current)
    setSelectedFile(null)
    setActiveTaskId(null)
    setTaskState(null)
    setErrorMessage(null)
    setUploading(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(val)
  }

  return (
    <Card className="shadow-sm border-emerald-200/70 dark:border-emerald-900/50 bg-gradient-to-br from-emerald-50/20 via-background to-background">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Sparkles className="h-4 w-4" />
            </div>
            <CardTitle className="text-base font-bold">
              Bank Statement Ingestion & Audit
            </CardTitle>
          </div>
          <Badge variant="outline" className="text-[10px] uppercase font-semibold text-emerald-700 dark:text-emerald-300 border-emerald-300">
            Automated Bank Parser
          </Badge>
        </div>
        <CardDescription className="text-xs">
          Upload any PDF bank statement, CSV bank export, or image receipt. Incoming deposits, wires, and ACH credits are extracted automatically and added to the ledger without manual typing.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Upload Zone */}
        {!uploading && (!taskState || taskState.status !== 'SUCCESS') && (
          <div>
            <div
              onDragOver={(e) => {
                e.preventDefault()
                setDragOver(true)
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all ${
                dragOver
                  ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30'
                  : selectedFile
                  ? 'border-emerald-300 bg-emerald-50/20 dark:bg-zinc-900/50'
                  : 'border-border/80 hover:border-emerald-400 hover:bg-muted/40'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.csv,.png,.jpg,.jpeg"
                onChange={handleFileChange}
                className="hidden"
              />

              {selectedFile ? (
                <div className="flex items-center justify-between max-w-md mx-auto p-2 bg-background rounded-lg border border-border">
                  <div className="flex items-center gap-3 text-left">
                    <FileSpreadsheet className="h-7 w-7 text-emerald-500 shrink-0" />
                    <div>
                      <p className="text-xs font-semibold text-foreground truncate max-w-[220px]">
                        {selectedFile.name}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {(selectedFile.size / 1024).toFixed(1)} KB
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      resetUpload()
                    }}
                    className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center space-y-2">
                  <div className="p-3 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
                    <UploadCloud className="h-6 w-6" />
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-xs font-semibold text-foreground">
                      Click to upload bank statement or drag and drop
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Supports PDF, CSV, PNG, JPG (up to 15MB)
                    </p>
                  </div>
                </div>
              )}
            </div>

            {selectedFile && (
              <div className="flex justify-end mt-3">
                <Button
                  onClick={handleUploadAndExtract}
                  disabled={uploading}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2 text-xs font-semibold h-9"
                >
                  <Landmark className="h-4 w-4" />
                  Extract Statement with AI
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Polling & Processing State */}
        {uploading && (
          <div className="p-6 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/30 dark:bg-emerald-950/20 text-center space-y-3">
            <div className="flex items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-emerald-600 dark:text-emerald-400" />
            </div>
            <div>
              <p className="text-sm font-bold text-foreground">
                Statement Extraction in Progress
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {taskState?.message || 'Processing statement deposits & transactions with AI...'}
              </p>
            </div>
            <div className="flex items-center justify-center gap-2">
              <Badge variant="outline" className="font-mono text-[10px] text-muted-foreground">
                Process ID: {activeTaskId}
              </Badge>
              <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-300 text-[10px] animate-pulse">
                {taskState?.status || 'PENDING'}
              </Badge>
            </div>
            <div className="pt-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={resetUpload}
                className="text-xs text-muted-foreground hover:text-foreground h-7"
              >
                Cancel
              </Button>
            </div>
          </div>
        )}

        {/* Success State */}
        {taskState?.status === 'SUCCESS' && (
          <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/20 space-y-3">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                <div>
                  <h4 className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                    Bank Statement Extraction Complete!
                  </h4>
                  <p className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80">
                    {taskState.result?.transactions && taskState.result.transactions.length > 0
                      ? `Extracted and committed ${taskState.result.total_extracted || taskState.result.transactions.length} transaction(s) directly to the Bank Ledger.`
                      : (taskState.message || 'Bank transactions recorded to database. Ready for AI invoice matching.')}
                  </p>
                </div>
              </div>
              <Button size="xs" variant="outline" onClick={resetUpload} className="text-xs">
                Upload Another
              </Button>
            </div>

            {/* Extracted Transactions Table */}
            {taskState.result?.transactions && taskState.result.transactions.length > 0 && (
              <div className="border border-border/80 rounded-lg overflow-hidden bg-background">
                <div className="max-h-64 overflow-y-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-muted/60 text-muted-foreground uppercase text-[10px] font-semibold sticky top-0">
                      <tr>
                        <th className="px-3 py-2">Ledger ID</th>
                        <th className="px-3 py-2">Date</th>
                        <th className="px-3 py-2">Description / Memo</th>
                        <th className="px-3 py-2">Amount Received</th>
                        <th className="px-3 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {taskState.result?.transactions?.map((tx) => (
                        <tr key={tx.id} className="hover:bg-muted/30 transition-colors">
                          <td className="px-3 py-2 font-mono font-bold text-foreground">
                            #TX-{tx.id}
                          </td>
                          <td className="px-3 py-2 text-muted-foreground whitespace-nowrap">
                            {tx.transaction_date}
                          </td>
                          <td className="px-3 py-2 font-medium text-foreground truncate max-w-[260px]">
                            {tx.description}
                          </td>
                          <td className="px-3 py-2 font-bold text-emerald-600 whitespace-nowrap">
                            {formatCurrency(Number(tx.received_amount))}
                          </td>
                          <td className="px-3 py-2">
                            <Badge variant="outline" className="text-[10px] bg-amber-500/10 text-amber-600 border-amber-300">
                              Unmatched
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="px-3 py-2 bg-muted/40 border-t border-border/60 flex items-center justify-between text-xs font-semibold">
                  <span className="text-muted-foreground">
                    Total Transactions Extracted: {taskState.result?.transactions?.length || 0}
                  </span>
                  <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                    Statement Total: {formatCurrency(Number(taskState.result?.total_amount || 0))}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Error State */}
        {errorMessage && (
          <div className="p-3 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20 flex items-start justify-between gap-3 text-xs text-rose-800 dark:text-rose-200">
            <div className="flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
            <button onClick={() => setErrorMessage(null)} className="text-xs opacity-70 hover:opacity-100">
              ✕
            </button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
