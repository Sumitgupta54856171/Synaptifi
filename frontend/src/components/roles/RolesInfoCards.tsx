import React from 'react'
import { Lock, KeyRound, ShieldAlert } from 'lucide-react'

interface RolesInfoCardsProps {
  permissionsCount: number
}

export const RolesInfoCards: React.FC<RolesInfoCardsProps> = ({ permissionsCount }) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div className="p-4 rounded-xl bg-card border border-border/80 shadow-xs flex items-center gap-3">
        <div className="h-10 w-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
          <Lock className="h-5 w-5" />
        </div>
        <div>
          <div className="text-xs font-semibold text-foreground">
            6 Built-In System Roles
          </div>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Standardized finance roles (Owner, Admin, Finance Mgr, Accountant, Approver, Viewer).
          </p>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-card border border-border/80 shadow-xs flex items-center gap-3">
        <div className="h-10 w-10 rounded-lg bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
          <KeyRound className="h-5 w-5" />
        </div>
        <div>
          <div className="text-xs font-semibold text-foreground">
            {permissionsCount} Granular Permissions
          </div>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Scoped to invoices, ledgers, reconciliations, billing, team, and APIs.
          </p>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-card border border-border/80 shadow-xs flex items-center gap-3">
        <div className="h-10 w-10 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
          <ShieldAlert className="h-5 w-5" />
        </div>
        <div>
          <div className="text-xs font-semibold text-foreground">
            Escalation Guard
          </div>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Users cannot grant permissions or roles that exceed their own authority level.
          </p>
        </div>
      </div>
    </div>
  )
}
