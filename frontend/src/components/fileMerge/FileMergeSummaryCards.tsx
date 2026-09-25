import React from 'react'
import { Files, FileSpreadsheet, Landmark, Sparkles } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import type { MergeProcessResponse } from '../../types'

interface FileMergeSummaryCardsProps {
  result: MergeProcessResponse
}

export const FileMergeSummaryCards: React.FC<FileMergeSummaryCardsProps> = ({ result }) => {
  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val)

  return (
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
            {result.total_files}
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
            {result.total_rows.toLocaleString()}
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
            {formatCurrency(result.total_amount)}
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
              result.total_rows > 0 ? result.total_amount / result.total_rows : 0
            )}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            Weighted average amount
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
