import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  fetchRoles,
  fetchPermissions,
  createCustomRole,
  deleteCustomRole,
} from '../services/api'
import type { Role } from '../types'
import { toast } from 'sonner'

export function useRolesQuery() {
  return useQuery({
    queryKey: ['roles'],
    queryFn: () => fetchRoles(),
  })
}

export function usePermissionsQuery() {
  return useQuery({
    queryKey: ['permissions'],
    queryFn: () => fetchPermissions(),
  })
}

export function useCreateRoleMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: { name: string; description?: string; permissions: string[] }) =>
      createCustomRole(payload),
    onSuccess: (created: Role) => {
      queryClient.invalidateQueries({ queryKey: ['roles'] })
      toast.success('Custom Role Created', {
        description: `Role ${created.name} is ready for team assignment.`,
      })
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to create role')
    },
  })
}

export function useDeleteRoleMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (roleId: number) => deleteCustomRole(roleId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roles'] })
      toast.success('Role deleted successfully')
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to delete role')
    },
  })
}
