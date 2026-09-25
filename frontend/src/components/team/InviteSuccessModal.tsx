import React, { useState } from 'react'
import { Check, Copy } from 'lucide-react'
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
import type { TeamInviteResponse } from '../../types'

interface InviteSuccessModalProps {
  inviteResult: TeamInviteResponse | null
  onClose: () => void
}

export const InviteSuccessModal: React.FC<InviteSuccessModalProps> = ({
  inviteResult,
  onClose,
}) => {
  const [copied, setCopied] = useState(false)

  const handleCopyLink = (url: string) => {
    navigator.clipboard.writeText(url)
    setCopied(true)
    toast.success('Invitation link copied to clipboard')
    setTimeout(() => setCopied(false), 2500)
  }

  return (
    <Dialog open={!!inviteResult} onOpenChange={(open) => !open && onClose()}>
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
                onClick={onClose}
                className="bg-indigo-600 text-white"
              >
                Done
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
