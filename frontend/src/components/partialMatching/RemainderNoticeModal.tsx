import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Send, Loader2 } from 'lucide-react'

function formatCurrency(val: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val)
}

interface RemainderNoticeModalProps {
  noticeInvoice: { id: number; number: string; vendor: string; remaining: number } | null
  noticeMessage: string
  sendingNotice: boolean
  onMessageChange: (msg: string) => void
  onClose: () => void
  onSend: () => void
}

export function RemainderNoticeModal({
  noticeInvoice,
  noticeMessage,
  sendingNotice,
  onMessageChange,
  onClose,
  onSend,
}: RemainderNoticeModalProps) {
  if (!noticeInvoice) return null

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base font-semibold">Send Remainder Payment Notice</DialogTitle>
          <DialogDescription className="text-xs">
            Dispatch an official reminder statement to {noticeInvoice.vendor} for the outstanding balance of{' '}
            <span className="font-semibold text-amber-600">
              {formatCurrency(noticeInvoice.remaining)}
            </span>{' '}
            on Invoice #{noticeInvoice.number}.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2 text-xs">
          <label className="font-medium text-foreground">Custom Message to Vendor (Optional)</label>
          <textarea
            rows={3}
            placeholder="e.g. Please remit the remaining balance by Friday to ensure accounts stay current..."
            value={noticeMessage}
            onChange={(e) => onMessageChange(e.target.value)}
            className="w-full text-xs p-2.5 rounded-md border border-border bg-background focus:outline-none focus:ring-1 focus:ring-teal-500"
          />
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={sendingNotice}
            className="text-xs"
          >
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={onSend}
            disabled={sendingNotice}
            className="bg-teal-600 hover:bg-teal-700 text-white text-xs gap-1.5"
          >
            {sendingNotice ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            Send Remainder Email
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
