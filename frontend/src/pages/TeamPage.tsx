import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import type { TeamMember, TeamInviteResponse } from '../types'
import {
  useTeamMembersQuery,
  useInviteMemberMutation,
  useRemoveMemberMutation,
} from '../hooks/useTeam'
import { useRolesQuery } from '../hooks/useRoles'
import { useCompanies } from '../hooks/useCompaniesManagement'
import {
  TeamHeader,
  TeamQuotaCards,
  TeamMembersTable,
  InviteMemberModal,
  InviteSuccessModal,
} from '../components/team'

export function TeamPage() {
  const { data: teamRes, isLoading: membersLoading } = useTeamMembersQuery()
  const { data: rolesRes, isLoading: rolesLoading } = useRolesQuery()
  const { data: companiesRes, isLoading: companiesLoading } = useCompanies()

  const inviteMemberMutation = useInviteMemberMutation()
  const removeMemberMutation = useRemoveMemberMutation()

  const [inviteModalOpen, setInviteModalOpen] = useState(false)
  const [inviteResult, setInviteResult] = useState<TeamInviteResponse | null>(null)

  const members = teamRes?.items || []
  const maxSeats = teamRes?.max_seats || 20
  const roles = rolesRes?.items || []
  const companies = companiesRes?.items || []
  const loading = membersLoading || rolesLoading || companiesLoading

  const handleInvite = async (data: {
    email: string
    role_id: number
    company_ids: number[]
  }) => {
    const res = await inviteMemberMutation.mutateAsync(data)
    setInviteResult(res)
    setInviteModalOpen(false)
  }

  const handleRemoveMember = async (member: TeamMember) => {
    if (member.role_code === 'OWNER') {
      const ownerCount = members.filter((m) => m.role_code === 'OWNER').length
      if (ownerCount <= 1) {
        toast.error('Cannot remove the organization owner')
        return
      }
    }

    if (
      !confirm(
        `Are you sure you want to remove ${member.full_name || member.email} from the organization?`
      )
    ) {
      return
    }

    await removeMemberMutation.mutateAsync(member.id)
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <TeamHeader
        onOpenInviteModal={() => setInviteModalOpen(true)}
        isSeatLimitReached={members.length >= maxSeats}
      />

      <TeamQuotaCards memberCount={members.length} maxSeats={maxSeats} />

      {loading ? (
        <div className="p-12 flex flex-col items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
          <p className="text-xs">Loading team roster...</p>
        </div>
      ) : (
        <TeamMembersTable members={members} onRemoveMember={handleRemoveMember} />
      )}

      <InviteMemberModal
        open={inviteModalOpen}
        onOpenChange={setInviteModalOpen}
        roles={roles}
        companies={companies}
        onSubmit={handleInvite}
        isLoading={inviteMemberMutation.isPending}
      />

      <InviteSuccessModal
        inviteResult={inviteResult}
        onClose={() => setInviteResult(null)}
      />
    </div>
  )
}
export default TeamPage
