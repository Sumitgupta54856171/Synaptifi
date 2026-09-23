import { useEffect, useState } from 'react'
import {
  Users,
  UserPlus,
  Shield,
  Trash2,
  Building2,
  Mail,
  Copy,
  Check,
  Loader2,
} from 'lucide-react'
import {
  fetchTeamMembers,
  inviteTeamMember,
  removeTeamMember,
  fetchRoles,
  fetchCompanies,
} from '../services/api'
import type { TeamMember, Role, Company, TeamInviteResponse } from '../types'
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

export function TeamPage() {
  const [members, setMembers] = useState<TeamMember[]>([])
  const [roles, setRoles] = useState<Role[]>([])
  const [companies, setCompanies] = useState<Company[]>([])
  const [maxSeats, setMaxSeats] = useState<number>(20)
  const [loading, setLoading] = useState<boolean>(true)

  // Invite Modal
  const [inviteModalOpen, setInviteModalOpen] = useState(false)
  const [inviting, setInviting] = useState(false)
  const [inviteEmail, setInviteEmail] = useState('')
  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null)
  const [selectedCompanyIds, setSelectedCompanyIds] = useState<number[]>([])

  // Invite Result Modal (showing link)
  const [inviteResult, setInviteResult] = useState<TeamInviteResponse | null>(null)
  const [copied, setCopied] = useState(false)

  const loadData = async () => {
    try {
      setLoading(true)
      const [membersRes, rolesRes, companiesRes] = await Promise.all([
        fetchTeamMembers(),
        fetchRoles(),
        fetchCompanies(),
      ])
      setMembers(membersRes.items || [])
      setMaxSeats(membersRes.max_seats || 20)
      setRoles(rolesRes.items || [])
      setCompanies(companiesRes.items || [])

      if (rolesRes.items.length > 0 && !selectedRoleId) {
        // Default to Accountant or Viewer
        const defaultRole =
          rolesRes.items.find((r) => r.code === 'ACCOUNTANT') ||
          rolesRes.items.find((r) => r.code === 'VIEWER') ||
          rolesRes.items[0]
        setSelectedRoleId(defaultRole.id)
      }

      // Default to all company IDs
      if (companiesRes.items.length > 0 && selectedCompanyIds.length === 0) {
        setSelectedCompanyIds(companiesRes.items.map((c) => c.id))
      }
    } catch (err: any) {
      toast.error('Failed to load team data: ' + (err.message || 'Unknown error'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const handleCompanyToggle = (companyId: number) => {
    setSelectedCompanyIds((prev) =>
      prev.includes(companyId)
        ? prev.filter((id) => id !== companyId)
        : [...prev, companyId]
    )
  }

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!inviteEmail.trim() || !selectedRoleId) {
      toast.error('Please provide an email address and select a role')
      return
    }

    try {
      setInviting(true)
      const res = await inviteTeamMember({
        email: inviteEmail.trim().toLowerCase(),
        role_id: selectedRoleId,
        company_ids: selectedCompanyIds,
      })

      setInviteResult(res)
      setInviteModalOpen(false)
      setInviteEmail('')
      toast.success('Invitation generated successfully', {
        description: `Invite link created for ${res.email}`,
      })
      await loadData()
    } catch (err: any) {
      toast.error(err.message || 'Failed to send invitation')
    } finally {
      setInviting(false)
    }
  }

  const handleCopyLink = (url: string) => {
    navigator.clipboard.writeText(url)
    setCopied(true)
    toast.success('Invitation link copied to clipboard')
    setTimeout(() => setCopied(false), 2500)
  }

  const handleRemoveMember = async (member: TeamMember) => {
    if (member.role_code === 'OWNER') {
      const ownerCount = members.filter((m) => m.role_code === 'OWNER').length
      if (ownerCount <= 1) {
        toast.error('Cannot remove the organization owner')
        return
      }
    }

    if (!confirm(`Are you sure you want to remove ${member.full_name || member.email} from the organization?`)) {
      return
    }

    try {
      await removeTeamMember(member.id)
      toast.success('Team member removed')
      await loadData()
    } catch (err: any) {
      toast.error(err.message || 'Failed to remove member')
    }
  }

  const getRoleBadgeVariant = (roleCode: string) => {
    switch (roleCode) {
      case 'OWNER':
        return 'bg-purple-600/15 text-purple-700 dark:text-purple-300 border-purple-500/30'
      case 'ADMIN':
        return 'bg-indigo-600/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30'
      case 'FINANCE_MANAGER':
        return 'bg-blue-600/15 text-blue-700 dark:text-blue-300 border-blue-500/30'
      case 'ACCOUNTANT':
        return 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
      case 'APPROVER':
        return 'bg-amber-600/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
      default:
        return 'bg-slate-600/15 text-slate-700 dark:text-slate-300 border-slate-500/30'
    }
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/80 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-indigo-600/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-foreground">
                Team & Seat Management
              </h1>
              <p className="text-xs text-muted-foreground">
                Collaborate with financial controllers, accountants, and approvers with granular role access.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button
            onClick={() => setInviteModalOpen(true)}
            disabled={members.length >= maxSeats}
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs h-9 shadow-xs"
          >
            <UserPlus className="h-4 w-4 mr-1.5" />
            Invite Team Member
          </Button>
        </div>
      </div>

      {/* Seat Quota & RBAC Indicator Card */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-card border border-border/80 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
              <span>Seat Quota</span>
              <Badge variant="outline" className="text-[10px] font-mono">
                {members.length} / {maxSeats} Active Seats
              </Badge>
            </div>
            <div className="w-full bg-muted rounded-full h-2 mt-2 overflow-hidden">
              <div
                className="bg-indigo-600 h-2 rounded-full transition-all duration-500"
                style={{
                  width: `${Math.min(100, (members.length / maxSeats) * 100)}%`,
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

      {/* Members Table */}
      <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
        <div className="p-4 border-b border-border/80 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-foreground">Active Members</h3>
            <p className="text-xs text-muted-foreground">
              Authorized users with workspace access to your financial organization.
            </p>
          </div>
          <Badge variant="secondary" className="text-xs font-medium">
            {members.length} {members.length === 1 ? 'Member' : 'Members'}
          </Badge>
        </div>

        {loading ? (
          <div className="p-12 flex flex-col items-center justify-center gap-2 text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
            <p className="text-xs">Loading team roster...</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border/80 bg-muted/40 text-muted-foreground font-semibold">
                  <th className="py-3 px-4">Member Name & Email</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Authorized Companies</th>
                  <th className="py-3 px-4">Joined Date</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {members.map((m) => (
                  <tr key={m.id} className="hover:bg-muted/30 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="h-8 w-8 rounded-full bg-indigo-600/15 text-indigo-700 dark:text-indigo-300 flex items-center justify-center font-bold text-xs shrink-0">
                          {(m.full_name || m.email).substring(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <div className="font-semibold text-foreground">
                            {m.full_name || 'Member'}
                          </div>
                          <div className="text-[11px] text-muted-foreground flex items-center gap-1">
                            <Mail className="h-3 w-3 inline opacity-70" />
                            {m.email}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <Badge
                        variant="outline"
                        className={cn('text-[10px] font-semibold tracking-wider', getRoleBadgeVariant(m.role_code))}
                      >
                        {m.role_name || m.role_code}
                      </Badge>
                    </td>

                    <td className="py-3.5 px-4">
                      {m.company_names && m.company_names.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {m.company_names.map((cName, idx) => (
                            <Badge key={idx} variant="secondary" className="text-[9px] px-1.5 py-0">
                              {cName}
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <span className="text-muted-foreground text-[11px]">All Entities (Admin)</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-muted-foreground">
                      {new Date(m.joined_at).toLocaleDateString()}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      {m.role_code !== 'OWNER' && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRemoveMember(m)}
                          className="h-7 w-7 text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          title="Remove Member"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Invite Member Dialog */}
      <Dialog open={inviteModalOpen} onOpenChange={setInviteModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-indigo-600" />
              Invite Team Member
            </DialogTitle>
            <DialogDescription>
              Grant access to an accountant, finance manager, or executive under your organization.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleInvite} className="space-y-4 py-2">
            <div>
              <label className="text-xs font-medium text-foreground block mb-1">
                Collaborator Email *
              </label>
              <Input
                type="email"
                placeholder="colleague@company.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                required
                className="text-xs"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-foreground block mb-1">
                Assigned Role *
              </label>
              <select
                value={selectedRoleId || ''}
                onChange={(e) => setSelectedRoleId(Number(e.target.value))}
                className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                required
              >
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.code}) {r.is_system ? '• System' : '• Custom'}
                  </option>
                ))}
              </select>
              {selectedRoleId && (
                <p className="text-[11px] text-muted-foreground mt-1.5">
                  {roles.find((r) => r.id === selectedRoleId)?.description}
                </p>
              )}
            </div>

            <div>
              <label className="text-xs font-medium text-foreground block mb-1.5">
                Authorized Company Access
              </label>
              <div className="space-y-1.5 max-h-36 overflow-y-auto border border-border/80 rounded-lg p-2.5 bg-muted/20">
                {companies.map((c) => {
                  const checked = selectedCompanyIds.includes(c.id)
                  return (
                    <label
                      key={c.id}
                      className="flex items-center gap-2 text-xs text-foreground cursor-pointer select-none hover:bg-muted/40 p-1 rounded"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => handleCompanyToggle(c.id)}
                        className="rounded border-input text-indigo-600 focus:ring-indigo-500 h-3.5 w-3.5"
                      />
                      <span className="font-medium">{c.name}</span>
                      <span className="text-muted-foreground text-[10px]">({c.currency})</span>
                      {c.is_default && (
                        <Badge variant="outline" className="text-[9px] px-1 py-0 ml-auto">
                          Default
                        </Badge>
                      )}
                    </label>
                  )
                })}
              </div>
              <p className="text-[10px] text-muted-foreground mt-1">
                Leave all checked for full organizational access across legal entities.
              </p>
            </div>

            <DialogFooter className="pt-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setInviteModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={inviting}
                className="bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                {inviting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                    Generating Invitation...
                  </>
                ) : (
                  'Generate Invitation'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Invitation Link Result Dialog */}
      <Dialog open={!!inviteResult} onOpenChange={() => setInviteResult(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-emerald-600">
              <Check className="h-5 w-5" />
              Invitation Created
            </DialogTitle>
            <DialogDescription>
              Share the invitation link with {inviteResult?.email}. It will expire in 7 days.
            </DialogDescription>
          </DialogHeader>

          {inviteResult && (
            <div className="space-y-3 py-2">
              <div>
                <label className="text-xs font-medium text-foreground block mb-1">
                  Invitation Link
                </label>
                <div className="flex items-center gap-1.5">
                  <Input
                    readOnly
                    value={inviteResult.invite_url}
                    className="text-xs font-mono bg-muted"
                  />
                  <Button
                    size="icon"
                    variant="outline"
                    onClick={() => handleCopyLink(inviteResult.invite_url)}
                    className="shrink-0 h-9 w-9"
                    title="Copy Link"
                  >
                    {copied ? (
                      <Check className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>

              <div className="text-[11px] text-muted-foreground p-2.5 rounded-lg bg-muted/40">
                The recipient can paste this link in their browser to accept the invitation and join your financial organization with their assigned permissions.
              </div>

              <DialogFooter className="pt-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setInviteResult(null)}
                  className="bg-indigo-600 text-white"
                >
                  Done
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
