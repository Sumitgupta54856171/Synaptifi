import React from 'react'
import { Shield, Building2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

interface TeamQuotaCardsProps {
  memberCount: number
  maxSeats: number
}

export const TeamQuotaCards: React.FC<TeamQuotaCardsProps> = ({
  memberCount,
  maxSeats,
}) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div className="p-4 rounded-xl bg-card border border-border/80 shadow-xs flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
            <span>Seat Quota</span>
            <Badge variant="outline" className="text-[10px] font-mono">
              {memberCount} / {maxSeats} Active Seats
            </Badge>
          </div>
          <div className="w-full bg-muted rounded-full h-2 mt-2 overflow-hidden">
            <div
              className="bg-indigo-600 h-2 rounded-full transition-all duration-500"
              style={{
                width: `${Math.min(100, (memberCount / maxSeats) * 100)}%`,
              }}
            />
          </div>
        </div>
        <p className="text-[11px] text-muted-foreground mt-3">
          {maxSeats >= 20
            ? 'SynaptiFi Business plan allows up to 20 seats with RBAC.'
            : 'Upgrade to Business plan ($300/mo) to unlock up to 20 collaborative seats.'}
        </p>
      </div>

      <div className="p-4 rounded-xl bg-card border border-border/80 shadow-xs flex items-center gap-3">
        <div className="h-10 w-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
          <Shield className="h-5 w-5" />
        </div>
        <div>
          <div className="text-xs font-semibold text-foreground">
            6 Built-In System Roles
          </div>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Owner, Admin, Finance Manager, Accountant, Approver, and Viewer, plus custom roles.
          </p>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-card border border-border/80 shadow-xs flex items-center gap-3">
        <div className="h-10 w-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
          <Building2 className="h-5 w-5" />
        </div>
        <div>
          <div className="text-xs font-semibold text-foreground">
            Per-Company Boundary Assignment
          </div>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Restrict members to specific subsidiaries or grant unrestricted cross-entity access.
          </p>
        </div>
      </div>
    </div>
  )
}
