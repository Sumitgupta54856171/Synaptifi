import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  fetchTeamMembers,
  inviteTeamMember,
  removeTeamMember,
} from '../services/api'
import type { TeamInviteResponse } from '../types'
import { toast } from 'sonner'

export function useTeamMembersQuery() {
  return useQuery({
    queryKey: ['teamMembers'],
    queryFn: () => fetchTeamMembers(),
  })
}

export function useInviteMemberMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: { email: string; role_id: number; company_ids: number[] }) =>
      inviteTeamMember(payload),
    onSuccess: (res: TeamInviteResponse) => {
      queryClient.invalidateQueries({ queryKey: ['teamMembers'] })
      toast.success('Invitation generated successfully', {
        description: `Invite link created for ${res.email}`,
      })
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to send invitation')
    },
  })
}

export function useRemoveMemberMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (memberId: number) => removeTeamMember(memberId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teamMembers'] })
      toast.success('Team member removed')
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to remove member')
    },
  })
}
