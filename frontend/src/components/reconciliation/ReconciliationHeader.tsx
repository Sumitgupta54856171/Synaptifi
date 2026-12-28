import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Bot, RefreshCw, Sparkles, Loader2, Square } from 'lucide-react'

interface ReconciliationHeaderProps {
  preview: boolean
  phase: string
  reconciling: boolean
  cancelling: boolean
  loading: boolean
  onRefresh: () => void
  onRunReconciliation: () => void
  onCancel: () => void
}

export function ReconciliationHeader({
  preview,
  phase,
  reconciling,
  cancelling,
  loading,
  onRefresh,
  onRunReconciliation,
  onCancel,
}: ReconciliationHeaderProps) {
  const pendingPhase = cancelling ? 'Waiting for cancellation confirmation…' : phase || 'Submitting reconciliation…'
  return (
    <Card className="shadow-xs border-border/80 bg-card text-card-foreground p-4 sm:p-6 rounded-2xl">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-800/50 shadow-xs">
              <Bot className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-foreground">
                  Autonomous AI Reconciliation Engine
                </h1>
                <Badge
                  variant="outline"
                  className="text-[10px] border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400"
                >
                  {preview ? 'Preview only' : 'Save results'}
                </Badge>
              </div>
            </div>
          </div>
          <p className="flex items-center gap-2 text-xs sm:text-sm text-muted-foreground max-w-2xl leading-relaxed">
            {reconciling && <Loader2 className="size-4 shrink-0 animate-spin text-indigo-500" aria-hidden />}
            <span role="status">{reconciling ? pendingPhase : preview
              ? 'Review proposed matches without changing invoices or payments.'
              : 'This run will save payments, open balances and exceptions.'}</span>
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5 w-full md:w-auto shrink-0">
          <Button
            onClick={onRefresh}
            variant="outline"
            className="border-border bg-background text-foreground hover:bg-muted h-10 sm:h-11 px-3 cursor-pointer"
            title="Refresh reconciliation data"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>

          {reconciling ? (
            <Button
              variant="destructive"
              disabled={!phase || cancelling}
              onClick={onCancel}
              className="flex-1 md:flex-initial h-10 sm:h-11 px-5 cursor-pointer"
            >
              <Square className="size-4" />
              <span>{cancelling ? 'Cancelling…' : 'Cancel run'}</span>
            </Button>
          ) : (
            <Button
              onClick={onRunReconciliation}
              className="flex-1 md:flex-initial bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-600/25 px-3 sm:px-5 py-2.5 font-semibold text-xs sm:text-sm h-10 sm:h-11 transition-all justify-center gap-2 cursor-pointer"
            >
              <Sparkles className="h-4 w-4 text-amber-300" />
              <span>{preview ? 'Preview AI Reconciliation' : 'Run AI Reconciliation'}</span>
            </Button>
          )}
        </div>
      </div>
    </Card>
  )
}
