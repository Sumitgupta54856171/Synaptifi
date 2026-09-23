import { useEffect, useState } from 'react'
import {
  ShieldCheck,
  ShieldAlert,
  Plus,
  Trash2,
  Lock,
  Loader2,
  KeyRound,
} from 'lucide-react'
import {
  fetchRoles,
  fetchPermissions,
  createCustomRole,
  deleteCustomRole,
} from '../services/api'
import type { Role, Permission } from '../types'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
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

export function RolesPage() {
  const [roles, setRoles] = useState<Role[]>([])
  const [permissions, setPermissions] = useState<Permission[]>([])
  const [loading, setLoading] = useState(true)

  // Create Role Modal
  const [modalOpen, setModalOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [roleName, setRoleName] = useState('')
  const [roleDescription, setRoleDescription] = useState('')
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([])

  const loadData = async () => {
    try {
      setLoading(true)
      const [rolesRes, permsRes] = await Promise.all([
        fetchRoles(),
        fetchPermissions(),
      ])
      setRoles(rolesRes.items || [])
      setPermissions(permsRes.items || [])
    } catch (err: any) {
      toast.error('Failed to load RBAC data: ' + (err.message || 'Unknown error'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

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

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!roleName.trim()) {
      toast.error('Role name is required')
      return
    }
    if (selectedPermissions.length === 0) {
      toast.error('Please select at least one permission for this role')
      return
    }

    try {
      setCreating(true)
      const created = await createCustomRole({
        name: roleName.trim(),
        description: roleDescription.trim() || undefined,
        permissions: selectedPermissions,
      })
      toast.success('Custom Role Created', {
        description: `Role ${created.name} is ready for team assignment.`,
      })
      setModalOpen(false)
      setRoleName('')
      setRoleDescription('')
      setSelectedPermissions([])
      await loadData()
    } catch (err: any) {
      toast.error(err.message || 'Failed to create role')
    } finally {
      setCreating(false)
    }
  }

  const handleDeleteRole = async (role: Role) => {
    if (role.is_system) {
      toast.error('System roles cannot be deleted')
      return
    }

    if (!confirm(`Are you sure you want to delete custom role "${role.name}"?`)) {
      return
    }

    try {
      await deleteCustomRole(role.id)
      toast.success(`Role ${role.name} deleted successfully`)
      await loadData()
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete role')
    }
  }

  const systemRoles = roles.filter((r) => r.is_system)
  const customRoles = roles.filter((r) => !r.is_system)

  // Group permissions by category
  const permissionsByCategory: Record<string, Permission[]> = {}
  permissions.forEach((p) => {
    const cat = p.category || 'General'
    if (!permissionsByCategory[cat]) permissionsByCategory[cat] = []
    permissionsByCategory[cat].push(p)
  })

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/80 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-indigo-600/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-foreground">
                Roles & Granular Permissions
              </h1>
              <p className="text-xs text-muted-foreground">
                Define access boundaries, enforce least privilege, and create bespoke custom roles.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button
            onClick={() => setModalOpen(true)}
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs h-9 shadow-xs"
          >
            <Plus className="h-4 w-4 mr-1.5" />
            Create Custom Role
          </Button>
        </div>
      </div>

      {/* Info Callout */}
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
              {permissions.length} Granular Permissions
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

      {/* Built-in System Roles Section */}
      {loading ? (
        <div className="p-12 flex flex-col items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
          <p className="text-xs">Loading roles and permission matrices...</p>
        </div>
      ) : (
        <>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-foreground">Default System Roles</h2>
              <Badge variant="outline" className="text-[10px] uppercase tracking-wider font-mono">
                System Protected
              </Badge>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {systemRoles.map((role) => (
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

      {/* Custom Roles Section */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-foreground">Custom Roles Engine</h2>
            <p className="text-xs text-muted-foreground">
              Bespoke roles tailored to your organization's specific approval and access policies.
            </p>
          </div>
          <Badge variant="secondary" className="text-xs font-medium">
            {customRoles.length} Custom {customRoles.length === 1 ? 'Role' : 'Roles'}
          </Badge>
        </div>

        {customRoles.length === 0 ? (
          <div className="p-8 rounded-xl bg-card border border-dashed border-border/80 text-center text-muted-foreground space-y-2">
            <KeyRound className="h-8 w-8 mx-auto opacity-40" />
            <p className="text-xs font-medium">No custom roles created yet.</p>
            <p className="text-[11px]">
              Create custom roles to grant restricted subsets of permissions to external auditors or contractors.
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setModalOpen(true)}
              className="text-xs mt-2"
            >
              <Plus className="h-3.5 w-3.5 mr-1" />
              Build Custom Role
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {customRoles.map((role) => (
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
                      onClick={() => handleDeleteRole(role)}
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
      </>
      )}

      {/* Create Custom Role Dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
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

          <form onSubmit={handleCreateRole} className="space-y-4 py-2 flex-1 overflow-hidden flex flex-col">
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
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={creating || selectedPermissions.length === 0}
                className="bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                {creating ? (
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
    </div>
  )
}
