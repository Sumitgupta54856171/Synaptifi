import React, { useState, useEffect } from 'react'
import { UserPlus, Loader2 } from 'lucide-react'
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
import type { Role, Company } from '../../types'

interface InviteMemberModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  roles: Role[]
  companies: Company[]
  onSubmit: (data: { email: string; role_id: number; company_ids: number[] }) => Promise<void>
  isLoading: boolean
}

export const InviteMemberModal: React.FC<InviteMemberModalProps> = ({
  open,
  onOpenChange,
  roles,
  companies,
  onSubmit,
  isLoading,
}) => {
  const [inviteEmail, setInviteEmail] = useState('')
  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null)
  const [selectedCompanyIds, setSelectedCompanyIds] = useState<number[]>([])

  useEffect(() => {
    if (roles.length > 0 && !selectedRoleId) {
      const defaultRole =
        roles.find((r) => r.code === 'ACCOUNTANT') ||
        roles.find((r) => r.code === 'VIEWER') ||
        roles[0]
      setSelectedRoleId(defaultRole.id)
    }
  }, [roles, selectedRoleId])

  useEffect(() => {
    if (companies.length > 0 && selectedCompanyIds.length === 0) {
      setSelectedCompanyIds(companies.map((c) => c.id))
    }
  }, [companies, selectedCompanyIds.length])

  const handleCompanyToggle = (companyId: number) => {
    setSelectedCompanyIds((prev) =>
      prev.includes(companyId)
        ? prev.filter((id) => id !== companyId)
        : [...prev, companyId]
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!inviteEmail.trim() || !selectedRoleId) {
      toast.error('Please provide an email address and select a role')
      return
    }

    await onSubmit({
      email: inviteEmail.trim().toLowerCase(),
      role_id: selectedRoleId,
      company_ids: selectedCompanyIds,
    })

    setInviteEmail('')
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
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

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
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
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isLoading}
              className="bg-indigo-600 hover:bg-indigo-700 text-white"
            >
              {isLoading ? (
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
  )
}
