import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { History, FileCode, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { AuditLogItem } from '../../types'

interface AuditLogTableProps {
  logs: AuditLogItem[]
  loading: boolean
  onSelectLog: (log: AuditLogItem) => void
}

export function AuditLogTable({
  logs,
  loading,
  onSelectLog,
}: AuditLogTableProps) {
  const getActionBadgeVariant = (action: string) => {
    if (action.includes('delete') || action.includes('revoke') || action.includes('remove')) {
      return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
    }
    if (action.includes('create') || action.includes('add') || action.includes('invite')) {
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
    }
    if (action.includes('update') || action.includes('edit')) {
      return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
    }
    return 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30'
  }

  return (
    <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
      <div className="p-4 border-b border-border/80 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-foreground">Audit Log Stream</h3>
          <p className="text-xs text-muted-foreground">
            Showing {logs.length} matching events.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="p-12 flex flex-col items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
          <p className="text-xs">Loading audit records...</p>
        </div>
      ) : logs.length === 0 ? (
        <div className="p-12 text-center text-muted-foreground space-y-2">
          <History className="h-8 w-8 mx-auto opacity-40" />
          <p className="text-xs font-medium">No matching audit logs found.</p>
          <p className="text-[11px]">Audit events are captured automatically as actions occur.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border/80 bg-muted/40 text-muted-foreground font-semibold">
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Actor</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Resource</th>
                <th className="py-3 px-4">IP Address</th>
                <th className="py-3 px-4 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-muted/30 transition-colors">
                  <td className="py-3 px-4 font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                    {new Date(log.created_at).toLocaleString()}
                  </td>

                  <td className="py-3 px-4 font-medium text-foreground">
                    {log.user_email || 'System Worker'}
                  </td>

                  <td className="py-3 px-4">
                    <Badge
                      variant="outline"
                      className={cn('text-[10px] font-mono font-semibold', getActionBadgeVariant(log.action))}
                    >
                      {log.action}
                    </Badge>
                  </td>

                  <td className="py-3 px-4 text-foreground font-mono text-[11px]">
                    {log.resource_type} {log.resource_id ? `#${log.resource_id}` : ''}
                  </td>

                  <td className="py-3 px-4 font-mono text-[11px] text-muted-foreground">
                    {log.ip_address || '—'}
                  </td>

                  <td className="py-3 px-4 text-right">
                    {log.details && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onSelectLog(log)}
                        className="h-7 text-[11px] px-2 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 cursor-pointer"
                      >
                        <FileCode className="h-3.5 w-3.5 mr-1" />
                        View Payload
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
