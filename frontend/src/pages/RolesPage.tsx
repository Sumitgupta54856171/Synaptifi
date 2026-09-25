import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import type { Role } from '../types'
import {
  useRolesQuery,
  usePermissionsQuery,
  useCreateRoleMutation,
  useDeleteRoleMutation,
} from '../hooks/useRoles'
import {
  RolesHeader,
  RolesInfoCards,
  SystemRolesSection,
  CustomRolesSection,
  CreateRoleModal,
} from '../components/roles'

export function RolesPage() {
  const { data: rolesRes, isLoading: rolesLoading } = useRolesQuery()
  const { data: permsRes, isLoading: permsLoading } = usePermissionsQuery()
  const createRoleMutation = useCreateRoleMutation()
  const deleteRoleMutation = useDeleteRoleMutation()

  const [modalOpen, setModalOpen] = useState(false)

  const roles = rolesRes?.items || []
  const permissions = permsRes?.items || []
  const loading = rolesLoading || permsLoading

  const systemRoles = roles.filter((r) => r.is_system)
  const customRoles = roles.filter((r) => !r.is_system)

  const handleCreateRole = async (data: {
    name: string
    description?: string
    permissions: string[]
  }) => {
    await createRoleMutation.mutateAsync(data)
    setModalOpen(false)
  }

  const handleDeleteRole = async (role: Role) => {
    if (role.is_system) return
    if (!confirm(`Are you sure you want to delete custom role "${role.name}"?`)) {
      return
    }
    await deleteRoleMutation.mutateAsync(role.id)
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <RolesHeader onOpenCreateModal={() => setModalOpen(true)} />
      <RolesInfoCards permissionsCount={permissions.length} />

      {loading ? (
        <div className="p-12 flex flex-col items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
          <p className="text-xs">Loading roles and permission matrices...</p>
        </div>
      ) : (
        <>
          <SystemRolesSection roles={systemRoles} />
          <CustomRolesSection
            roles={customRoles}
            onOpenCreateModal={() => setModalOpen(true)}
            onDeleteRole={handleDeleteRole}
          />
        </>
      )}

      <CreateRoleModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        permissions={permissions}
        onSubmit={handleCreateRole}
        isLoading={createRoleMutation.isPending}
      />
    </div>
  )
}
export default RolesPage
