import { Percent, RefreshCw, Sparkles, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

interface PartialMatchingHeaderProps {
  scanning: boolean
  loading: boolean
  onScan: () => void
  onRefresh: () => void
}

export function PartialMatchingHeader({
  scanning,
  loading,
  onScan,
  onRefresh,
}: PartialMatchingHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-6">
      <div>
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-teal-500/10 text-teal-600 dark:text-teal-400">
            <Percent className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                Partial Payment Reconciliation
              </h1>
              <Badge
                variant="outline"
                className="bg-teal-500/10 text-teal-600 border-teal-500/20 text-xs font-semibold"
              >
                Human-in-the-Loop
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground mt-0.5">
              Review and approve partial payments flagged during AI reconciliation, track remaining balances, and automatically schedule vendor reminders.
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Button
          variant="outline"
          onClick={onRefresh}
          disabled={scanning || loading}
          className="gap-2 text-xs font-medium border-border"
        >
          <RefreshCw className={`h-4 w-4 ${scanning ? 'animate-spin' : ''}`} />
          Refresh
        </Button>

        <Button
          onClick={onScan}
          disabled={scanning || loading}
          className="bg-teal-600 hover:bg-teal-700 text-white gap-2 font-semibold text-xs shadow-xs"
        >
          {scanning ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Scanning Tranches...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              Scan Partial Payments
            </>
          )}
        </Button>
      </div>
    </div>
  )
}
