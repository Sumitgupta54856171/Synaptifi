import React from 'react'
import { Mail, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { TeamMember } from '../../types'

interface TeamMembersTableProps {
  members: TeamMember[]
  onRemoveMember: (member: TeamMember) => void
}

export const TeamMembersTable: React.FC<TeamMembersTableProps> = ({
  members,
  onRemoveMember,
}) => {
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
                      onClick={() => onRemoveMember(m)}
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
    </div>
  )
}
