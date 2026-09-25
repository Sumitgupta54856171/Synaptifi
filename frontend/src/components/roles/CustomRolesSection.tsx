import React from 'react'
import { KeyRound, Plus, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { Role } from '../../types'

interface CustomRolesSectionProps {
  roles: Role[]
  onOpenCreateModal: () => void
  onDeleteRole: (role: Role) => void
}

export const CustomRolesSection: React.FC<CustomRolesSectionProps> = ({
  roles,
  onOpenCreateModal,
  onDeleteRole,
}) => {
  return (
    <div className="space-y-3 pt-2">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-foreground">Custom Roles Engine</h2>
          <p className="text-xs text-muted-foreground">
            Bespoke roles tailored to your organization's specific approval and access policies.
          </p>
        </div>
        <Badge variant="secondary" className="text-xs font-medium">
          {roles.length} Custom {roles.length === 1 ? 'Role' : 'Roles'}
        </Badge>
      </div>

      {roles.length === 0 ? (
        <div className="p-8 rounded-xl bg-card border border-dashed border-border/80 text-center text-muted-foreground space-y-2">
          <KeyRound className="h-8 w-8 mx-auto opacity-40" />
          <p className="text-xs font-medium">No custom roles created yet.</p>
          <p className="text-[11px]">
            Create custom roles to grant restricted subsets of permissions to external auditors or contractors.
          </p>
          <Button
            size="sm"
            variant="outline"
            onClick={onOpenCreateModal}
            className="text-xs mt-2"
          >
            <Plus className="h-3.5 w-3.5 mr-1" />
            Build Custom Role
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {roles.map((role) => (
            <div
              key={role.id}
              className="p-4 rounded-xl bg-card border border-border/80 shadow-xs flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <div className="font-semibold text-sm text-foreground">{role.name}</div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {role.description || 'No description provided'}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => onDeleteRole(role)}
                    className="h-7 w-7 text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>

                <div className="flex flex-wrap gap-1 mt-3 max-h-24 overflow-y-auto">
                  {role.permissions.map((perm) => (
                    <Badge
                      key={perm}
                      variant="outline"
                      className="text-[9px] font-mono px-1.5 py-0 bg-muted/40"
                    >
                      {perm}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-border/60 mt-3 flex items-center justify-between text-[11px] text-muted-foreground">
                <span>{role.permissions.length} Selected Permissions</span>
                <Badge variant="secondary" className="text-[9px]">Custom</Badge>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
