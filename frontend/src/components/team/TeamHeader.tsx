import React from 'react'
import { Users, UserPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface TeamHeaderProps {
  onOpenInviteModal: () => void
  isSeatLimitReached: boolean
}

export const TeamHeader: React.FC<TeamHeaderProps> = ({
  onOpenInviteModal,
  isSeatLimitReached,
}) => {
  return (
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
          onClick={onOpenInviteModal}
          disabled={isSeatLimitReached}
          className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs h-9 shadow-xs"
        >
          <UserPlus className="h-4 w-4 mr-1.5" />
          Invite Team Member
        </Button>
      </div>
    </div>
  )
}
