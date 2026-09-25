import React from 'react'
import { Lock } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import type { Role } from '../../types'

interface SystemRolesSectionProps {
  roles: Role[]
}

export const SystemRolesSection: React.FC<SystemRolesSectionProps> = ({ roles }) => {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-foreground">Default System Roles</h2>
        <Badge variant="outline" className="text-[10px] uppercase tracking-wider font-mono">
          System Protected
        </Badge>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {roles.map((role) => (
          <div
            key={role.id}
            className="p-4 rounded-xl bg-card border border-border/80 shadow-xs flex flex-col justify-between"
          >
            <div>
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="font-semibold text-sm text-foreground">{role.name}</div>
                <Badge variant="secondary" className="text-[9px] font-mono uppercase">
                  {role.code}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground line-clamp-2 mb-3">
                {role.description}
              </p>
            </div>

            <div className="pt-3 border-t border-border/60 flex items-center justify-between text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1 font-medium">
                <Lock className="h-3 w-3 inline text-indigo-500" />
                {role.permissions.length} Permissions
              </span>
              <span className="text-[10px] bg-muted/60 px-1.5 py-0.5 rounded">Immutable</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
