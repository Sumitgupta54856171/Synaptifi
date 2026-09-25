import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Mail, Send, Loader2 } from 'lucide-react'
import type { Invoice, EmailConfigStatus } from '../../types'

interface VendorInquiryModalProps {
  reviewingEmailInvoice: Invoice | null
  emailRecipient: string
  emailDraftText: string
  generatingEmail: boolean
  sendingEmail: boolean
  emailConfig: EmailConfigStatus | null
  onEmailRecipientChange: (val: string) => void
  onEmailDraftTextChange: (val: string) => void
  onClose: () => void
  onSendEmail: () => void
}

export function VendorInquiryModal({
  reviewingEmailInvoice,
  emailRecipient,
  emailDraftText,
  generatingEmail,
  sendingEmail,
  emailConfig,
  onEmailRecipientChange,
  onEmailDraftTextChange,
  onClose,
  onSendEmail,
}: VendorInquiryModalProps) {
  if (!reviewingEmailInvoice) return null

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-base font-bold flex items-center gap-2">
            <Mail className="h-5 w-5 text-indigo-600" />
            <span>Vendor Discrepancy Inquiry Dispatch</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground pt-1">
            SynaptiFi has generated a professional inquiry to request documentation or clarification for this discrepancy.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3.5 py-2">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-foreground">Vendor Email</label>
            <Input
              value={emailRecipient}
              onChange={(e) => onEmailRecipientChange(e.target.value)}
              placeholder="vendor-ap@company.com"
              className="text-xs font-mono"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-foreground">Email Draft</label>
              {generatingEmail && (
                <span className="text-[11px] text-indigo-600 flex items-center gap-1 font-medium">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Generating AI Draft...
                </span>
              )}
            </div>
            <Textarea
              value={emailDraftText}
              onChange={(e) => onEmailDraftTextChange(e.target.value)}
              placeholder="Drafting inquiry message..."
              className="text-xs font-mono min-h-[160px] leading-relaxed"
            />
          </div>

          {emailConfig && !emailConfig.is_configured && (
            <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs">
              <span className="font-semibold">Note:</span> Real Gmail is not configured. Dispatched messages will be logged and confirmed via the audit trail.
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            variant="outline"
            onClick={onClose}
            disabled={sendingEmail}
            className="text-xs cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            onClick={onSendEmail}
            disabled={sendingEmail || generatingEmail || !emailDraftText.trim()}
            className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold gap-1.5 cursor-pointer"
          >
            {sendingEmail ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            <span>Dispatch Email</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
