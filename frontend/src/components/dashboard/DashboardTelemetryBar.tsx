import React from 'react'
import { Bot, Database, Layers, Mail } from 'lucide-react'
import type { EmailConfigStatus } from '../../types'

interface DashboardTelemetryBarProps {
  totalInvoices: number
  emailConfig: EmailConfigStatus | null | undefined
}

export const DashboardTelemetryBar: React.FC<DashboardTelemetryBarProps> = ({
  totalInvoices,
  emailConfig,
}) => {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
      <div className="p-3 rounded-xl border border-border/70 bg-card/60 flex items-center gap-2.5 text-xs">
        <div className="p-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 shrink-0">
          <Bot className="h-4 w-4" />
        </div>
        <div className="truncate">
          <p className="font-semibold text-foreground truncate">Autonomous Agent</p>
          <p className="text-[10px] text-emerald-600 font-medium flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 inline-block" />
            Online & Ready
          </p>
        </div>
      </div>

      <div className="p-3 rounded-xl border border-border/70 bg-card/60 flex items-center gap-2.5 text-xs">
        <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 shrink-0">
          <Database className="h-4 w-4" />
        </div>
        <div className="truncate">
          <p className="font-semibold text-foreground truncate">PostgreSQL Ledger</p>
          <p className="text-[10px] text-muted-foreground truncate">{totalInvoices} Records Synced</p>
        </div>
      </div>

      <div className="p-3 rounded-xl border border-border/70 bg-card/60 flex items-center gap-2.5 text-xs">
        <div className="p-2 rounded-lg bg-purple-50 dark:bg-purple-950/50 text-purple-600 shrink-0">
          <Layers className="h-4 w-4" />
        </div>
        <div className="truncate">
          <p className="font-semibold text-foreground truncate">Split Payment Scan</p>
          <p className="text-[10px] text-muted-foreground truncate">Multi-Match Active</p>
        </div>
      </div>

      <div className="p-3 rounded-xl border border-border/70 bg-card/60 flex items-center gap-2.5 text-xs">
        <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 shrink-0">
          <Mail className="h-4 w-4" />
        </div>
        <div className="truncate">
          <p className="font-semibold text-foreground truncate">Vendor Dispatch</p>
          <p className="text-[10px] text-muted-foreground truncate">
            {emailConfig?.is_configured ? 'Gmail Connected' : 'Simulated Ready'}
          </p>
        </div>
      </div>
    </div>
  )
}
