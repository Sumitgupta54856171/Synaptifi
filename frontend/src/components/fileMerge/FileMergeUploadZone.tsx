import React, { useRef, useState } from 'react'
import { UploadCloud, Plus, X, AlertCircle, CheckCircle2, Loader2, Sparkles } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

interface FileMergeUploadZoneProps {
  mergeType: 'invoices' | 'bank_ledger'
  files: File[]
  onFilesAdded: (files: FileList | File[]) => void
  onRemoveFile: (index: number) => void
  onClearAll: () => void
  onMerge: () => void
  isProcessing: boolean
}

export const FileMergeUploadZone: React.FC<FileMergeUploadZoneProps> = ({
  mergeType,
  files,
  onFilesAdded,
  onRemoveFile,
  onClearAll,
  onMerge,
  isProcessing,
}) => {
  const [isDragging, setIsDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`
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
      onFilesAdded(e.dataTransfer.files)
    }
  }

  return (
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
                onFilesAdded(e.target.files)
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
                  onClick={onClearAll}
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
                        onRemoveFile(idx)
                      }}
                      className="text-muted-foreground hover:text-rose-500 p-1 rounded-md transition cursor-pointer"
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
                onClick={onMerge}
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
  )
}
