import { useEffect, useState } from 'react'
import {
  History,
  Shield,
  Search,
  RefreshCw,
  FileCode,
  Loader2,
  Building,
} from 'lucide-react'
import { fetchAuditLogs, fetchCompanies } from '../services/api'
import type { AuditLogItem, Company } from '../types'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

export function AuditLogPage() {
  const [logs, setLogs] = useState<AuditLogItem[]>([])
  const [companies, setCompanies] = useState<Company[]>([])
  const [loading, setLoading] = useState(true)

  // Filters
  const [searchTerm, setSearchTerm] = useState('')
  const [resourceFilter, setResourceFilter] = useState('ALL')
  const [companyFilter, setCompanyFilter] = useState<string>('ALL')

  // Details Modal
  const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null)

  const loadData = async () => {
    try {
      setLoading(true)
      const params: any = {}
      if (resourceFilter !== 'ALL') params.resource_type = resourceFilter
      if (companyFilter !== 'ALL') params.company_id = Number(companyFilter)

      const [logRes, compRes] = await Promise.all([
        fetchAuditLogs(params),
        fetchCompanies(),
      ])
      setLogs(logRes.items || [])
      setCompanies(compRes.items || [])
    } catch (err: any) {
      toast.error('Failed to load audit logs: ' + (err.message || 'Unknown error'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [resourceFilter, companyFilter])

  const filteredLogs = logs.filter((log) => {
    if (!searchTerm) return true
    const term = searchTerm.toLowerCase()
    const emailMatch = (log.user_email || '').toLowerCase().includes(term)
    const actionMatch = log.action.toLowerCase().includes(term)
    const resourceMatch = log.resource_type.toLowerCase().includes(term)
    return emailMatch || actionMatch || resourceMatch
  })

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
    <div className="workspace-page space-y-6 max-w-6xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/80 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-indigo-600/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <History className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-foreground">
                Audit Trail & Governance Logs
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
            onClick={loadData}
            disabled={loading}
            className="text-xs h-9 gap-1.5"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-card border border-border/80 shadow-xs flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <History className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Recorded Events</div>
            <div className="text-lg font-bold text-foreground">{logs.length}</div>
            <p className="text-[11px] text-muted-foreground mt-0.5">Chronologically ordered</p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-card border border-border/80 shadow-xs flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Append-Only Immutability</div>
            <div className="text-lg font-bold text-emerald-600">Enforced</div>
            <p className="text-[11px] text-muted-foreground mt-0.5">Non-modifiable audit store</p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-card border border-border/80 shadow-xs flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
            <Building className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Company Scoped</div>
            <div className="text-lg font-bold text-purple-600">{companies.length} Entities</div>
            <p className="text-[11px] text-muted-foreground mt-0.5">Multi-entity traceability</p>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 bg-card p-3 rounded-xl border border-border/80 shadow-xs">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by actor email, action, or resource..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-8 text-xs h-9"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={resourceFilter}
            onChange={(e) => setResourceFilter(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="ALL">All Resource Types</option>
            <option value="invoice">Invoices</option>
            <option value="bank_ledger">Bank Ledger</option>
            <option value="reconciliation">Reconciliation</option>
            <option value="company">Companies</option>
            <option value="team">Team Members</option>
            <option value="role">Roles & RBAC</option>
            <option value="api_key">API Keys</option>
            <option value="webhook">Webhooks</option>
          </select>

          <select
            value={companyFilter}
            onChange={(e) => setCompanyFilter(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="ALL">All Entities</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Audit Log Table */}
      <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
        <div className="p-4 border-b border-border/80 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-foreground">Audit Log Stream</h3>
            <p className="text-xs text-muted-foreground">
              Showing {filteredLogs.length} matching events.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="p-12 flex flex-col items-center justify-center gap-2 text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
            <p className="text-xs">Loading audit records...</p>
          </div>
        ) : filteredLogs.length === 0 ? (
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
                {filteredLogs.map((log) => (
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
                          onClick={() => setSelectedLog(log)}
                          className="h-7 text-[11px] px-2 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50"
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

      {/* Details Dialog */}
      <Dialog open={!!selectedLog} onOpenChange={() => setSelectedLog(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-mono text-sm">
              <FileCode className="h-4 w-4 text-indigo-600" />
              Event Payload: {selectedLog?.action}
            </DialogTitle>
            <DialogDescription>
              Recorded on {selectedLog && new Date(selectedLog.created_at).toLocaleString()}
            </DialogDescription>
          </DialogHeader>

          {selectedLog && (
            <div className="space-y-3 py-2">
              <div className="grid grid-cols-2 gap-2 text-xs border-b border-border pb-3">
                <div>
                  <span className="text-muted-foreground">Actor:</span>{' '}
                  <span className="font-medium text-foreground">{selectedLog.user_email}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Resource:</span>{' '}
                  <span className="font-mono text-foreground">{selectedLog.resource_type}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">IP Address:</span>{' '}
                  <span className="font-mono text-foreground">{selectedLog.ip_address || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Resource ID:</span>{' '}
                  <span className="font-mono text-foreground">{selectedLog.resource_id || 'N/A'}</span>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground block mb-1">
                  Metadata & Parameters:
                </label>
                <pre className="p-3 bg-muted rounded-lg font-mono text-[11px] overflow-x-auto max-h-60 text-foreground">
                  {(() => {
                    try {
                      return JSON.stringify(JSON.parse(selectedLog.details || '{}'), null, 2)
                    } catch {
                      return selectedLog.details || '{}'
                    }
                  })()}
                </pre>
              </div>

              <div className="pt-2 flex justify-end">
                <Button size="sm" onClick={() => setSelectedLog(null)} className="text-xs">
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
