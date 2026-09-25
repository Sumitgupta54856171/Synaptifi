import { Button } from '@/components/ui/button'
import { History, RefreshCw } from 'lucide-react'
import { cn } from '@/lib/utils'

interface AuditLogHeaderProps {
  loading: boolean
  onRefresh: () => void
}

export function AuditLogHeader({ loading, onRefresh }: AuditLogHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/80 pb-5">
      <div>
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-indigo-600/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
            <History className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              Audit Trail &amp; Governance Logs
            </h1>
            <p className="text-xs text-muted-foreground">
              Append-only immutable record of all financial transactions, company operations, and RBAC events.
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={onRefresh}
          disabled={loading}
          className="text-xs h-9 gap-1.5 cursor-pointer"
        >
          <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
          Refresh
        </Button>
      </div>
    </div>
  )
}
