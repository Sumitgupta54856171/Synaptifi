import { History, Shield, Building } from 'lucide-react'

interface AuditLogMetricsProps {
  totalEvents: number
  totalCompanies: number
}

export function AuditLogMetrics({ totalEvents, totalCompanies }: AuditLogMetricsProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div className="p-4 rounded-xl bg-card border border-border/80 shadow-xs flex items-center gap-3">
        <div className="h-10 w-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
          <History className="h-5 w-5" />
        </div>
        <div>
          <div className="text-xs text-muted-foreground">Recorded Events</div>
          <div className="text-lg font-bold text-foreground">{totalEvents}</div>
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
          <div className="text-lg font-bold text-purple-600">{totalCompanies} Entities</div>
          <p className="text-[11px] text-muted-foreground mt-0.5">Multi-entity traceability</p>
        </div>
      </div>
    </div>
  )
}
