import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Loader2 } from 'lucide-react'
import type { PartialMatchCandidate } from '../../types'

function formatCurrency(val: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val)
}

interface RejectPartialModalProps {
  candidate: PartialMatchCandidate | null
  rejectReason: string
  rejecting: boolean
  onReasonChange: (reason: string) => void
  onClose: () => void
  onConfirmReject: () => void
}

export function RejectPartialModal({
  candidate,
  rejectReason,
  rejecting,
  onReasonChange,
  onClose,
  onConfirmReject,
}: RejectPartialModalProps) {
  if (!candidate) return null

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base font-semibold">Reject Partial Match Candidate</DialogTitle>
          <DialogDescription className="text-xs">
            Rejecting this correlation leaves Bank Ledger #{candidate.ledger_id} (
            {formatCurrency(candidate.ledger_amount || 0)}) available for matching elsewhere.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2 text-xs">
          <label className="font-medium text-foreground">Reason for Rejection (Optional)</label>
          <Input
            placeholder="e.g. Deposit belongs to a different project or vendor..."
            value={rejectReason}
            onChange={(e) => onReasonChange(e.target.value)}
            className="text-xs"
          />
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={rejecting}
            className="text-xs"
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            size="sm"
            onClick={onConfirmReject}
            disabled={rejecting}
            className="text-xs gap-1.5"
          >
            {rejecting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            Confirm Rejection
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
