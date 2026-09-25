import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { CheckCircle2, XCircle, Loader2 } from 'lucide-react'
import type { Invoice } from '../../types'

interface ResolutionModalProps {
  resolvingItem: {
    invoice: Invoice
    action: 'paid' | 'rejected'
  } | null
  resolutionNote: string
  processingId: number | null
  onNoteChange: (val: string) => void
  onClose: () => void
  onConfirm: () => void
}

export function ResolutionModal({
  resolvingItem,
  resolutionNote,
  processingId,
  onNoteChange,
  onClose,
  onConfirm,
}: ResolutionModalProps) {
  if (!resolvingItem) return null

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val)

  const isPaid = resolvingItem.action === 'paid'

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base font-bold flex items-center gap-2">
            {isPaid ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            ) : (
              <XCircle className="h-5 w-5 text-rose-600" />
            )}
            <span>Confirm {isPaid ? 'Approval & Auto-Pay' : 'Rejection'}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground pt-1">
            You are about to manually resolve Invoice #{resolvingItem.invoice.id} (
            {resolvingItem.invoice.vendor_name}) for {formatCurrency(resolvingItem.invoice.amount)}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-2">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-foreground">
              Reviewer Audit Note (Optional)
            </label>
            <Textarea
              value={resolutionNote}
              onChange={(e) => onNoteChange(e.target.value)}
              placeholder="Add notes for audit compliance..."
              className="text-xs min-h-[80px]"
            />
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            variant="outline"
            onClick={onClose}
            disabled={processingId !== null}
            className="text-xs cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            onClick={onConfirm}
            disabled={processingId !== null}
            className={`text-xs font-semibold text-white cursor-pointer ${
              isPaid
                ? 'bg-emerald-600 hover:bg-emerald-500'
                : 'bg-rose-600 hover:bg-rose-500'
            }`}
          >
            {processingId !== null ? (
              <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
            ) : null}
            <span>Confirm {isPaid ? 'Approval' : 'Rejection'}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
