import React from 'react'
import { Files } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import type { MergeProcessResponse } from '../../types'

interface FileMergeSourceBreakdownProps {
  result: MergeProcessResponse
}

export const FileMergeSourceBreakdown: React.FC<FileMergeSourceBreakdownProps> = ({ result }) => {
  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val)

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`
  }

  return (
    <Card className="border-border/60">
      <CardHeader className="py-3 px-5 border-b border-border/40">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <Files className="h-4 w-4 text-primary" />
          Source File Breakdown
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {result.files_summary.map((summary, idx) => (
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
                  {result.total_amount > 0
                    ? `${((summary.amount_sum / result.total_amount) * 100).toFixed(1)}%`
                    : '0%'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
