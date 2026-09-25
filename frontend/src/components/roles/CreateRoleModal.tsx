import React, { useState } from 'react'
import { KeyRound, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import type { Permission } from '../../types'

interface CreateRoleModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  permissions: Permission[]
  onSubmit: (data: { name: string; description?: string; permissions: string[] }) => Promise<void>
  isLoading: boolean
}

export const CreateRoleModal: React.FC<CreateRoleModalProps> = ({
  open,
  onOpenChange,
  permissions,
  onSubmit,
  isLoading,
}) => {
  const [roleName, setRoleName] = useState('')
  const [roleDescription, setRoleDescription] = useState('')
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([])

  const handleTogglePermission = (permKey: string) => {
    setSelectedPermissions((prev) =>
      prev.includes(permKey)
        ? prev.filter((k) => k !== permKey)
        : [...prev, permKey]
    )
  }

  const handleSelectAllCategory = (categoryPerms: Permission[]) => {
    const keys = categoryPerms.map((p) => p.key)
    const allSelected = keys.every((k) => selectedPermissions.includes(k))
    if (allSelected) {
      setSelectedPermissions((prev) => prev.filter((k) => !keys.includes(k)))
    } else {
      setSelectedPermissions((prev) => Array.from(new Set([...prev, ...keys])))
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!roleName.trim()) {
      toast.error('Role name is required')
      return
    }
    if (selectedPermissions.length === 0) {
      toast.error('Please select at least one permission for this role')
      return
    }

    await onSubmit({
      name: roleName.trim(),
      description: roleDescription.trim() || undefined,
      permissions: selectedPermissions,
    })

    setRoleName('')
    setRoleDescription('')
    setSelectedPermissions([])
  }

  // Group permissions by category
  const permissionsByCategory: Record<string, Permission[]> = {}
  permissions.forEach((p) => {
    const cat = p.category || 'General'
    if (!permissionsByCategory[cat]) permissionsByCategory[cat] = []
    permissionsByCategory[cat].push(p)
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-indigo-600" />
            Create Custom Role
          </DialogTitle>
          <DialogDescription>
            Configure granular permissions for this role. Privilege escalation prevention applies.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2 flex-1 overflow-hidden flex flex-col">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 shrink-0">
            <div>
              <label className="text-xs font-medium text-foreground block mb-1">
                Role Display Name *
              </label>
              <Input
                placeholder="e.g. Compliance Auditor"
                value={roleName}
                onChange={(e) => setRoleName(e.target.value)}
                required
                className="text-xs"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-foreground block mb-1">
                Role Description
              </label>
              <Input
                placeholder="e.g. Read-only access to audit logs and reconciliations"
                value={roleDescription}
                onChange={(e) => setRoleDescription(e.target.value)}
                className="text-xs"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto border border-border/80 rounded-xl p-3 space-y-4 bg-muted/10">
            <div className="flex items-center justify-between pb-1 border-b border-border/60">
              <span className="text-xs font-bold text-foreground">
                Granular Permission Matrix ({selectedPermissions.length} selected)
              </span>
            </div>

            {Object.entries(permissionsByCategory).map(([category, perms]) => {
              const allCatSelected = perms.every((p) => selectedPermissions.includes(p.key))
              return (
                <div key={category} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-foreground uppercase tracking-wider text-[10px] text-indigo-600 dark:text-indigo-400">
                      {category}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSelectAllCategory(perms)}
                      className="text-[10px] text-muted-foreground hover:text-foreground font-medium"
                    >
                      {allCatSelected ? 'Deselect All' : 'Select All'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {perms.map((perm) => {
                      const checked = selectedPermissions.includes(perm.key)
                      return (
                        <label
                          key={perm.key}
                          className={cn(
                            'flex items-start gap-2 p-2 rounded-lg border text-xs cursor-pointer select-none transition',
                            checked
                              ? 'bg-indigo-50/70 dark:bg-indigo-950/40 border-indigo-300 dark:border-indigo-700'
                              : 'bg-card border-border/70 hover:bg-muted/30'
                          )}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => handleTogglePermission(perm.key)}
                            className="mt-0.5 rounded border-input text-indigo-600 focus:ring-indigo-500 h-3.5 w-3.5"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="font-mono text-[11px] font-semibold text-foreground">
                              {perm.key}
                            </div>
                            <p className="text-[10.5px] text-muted-foreground leading-tight mt-0.5">
                              {perm.description}
                            </p>
                          </div>
                        </label>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>

          <DialogFooter className="pt-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isLoading || selectedPermissions.length === 0}
              className="bg-indigo-600 hover:bg-indigo-700 text-white"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                  Creating Role...
                </>
              ) : (
                'Create Role'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
