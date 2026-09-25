import React, { useState, useEffect } from 'react'
import { FileSpreadsheet, Send, Loader2 } from 'lucide-react'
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
import { toast } from '@/components/ui/sonner'
import type { AlertIssueListResponse } from '../../types'

interface EmailReportModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialEmail?: string
  data: AlertIssueListResponse | null | undefined
  onSendReport: (data: { recipient_email: string; include_resolved: boolean }) => Promise<void>
  isLoading: boolean
}

export const EmailReportModal: React.FC<EmailReportModalProps> = ({
  open,
  onOpenChange,
  initialEmail = '',
  data,
  onSendReport,
  isLoading,
}) => {
  const [recipientEmail, setRecipientEmail] = useState(initialEmail)
  const [includeResolvedInEmail, setIncludeResolvedInEmail] = useState(false)

  useEffect(() => {
    if (initialEmail && !recipientEmail) {
      setRecipientEmail(initialEmail)
    }
  }, [initialEmail, recipientEmail])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const target = recipientEmail.trim()
    if (!target) {
      toast.error('Email Required', { description: 'Please provide a valid recipient email address.' })
      return
    }

    await onSendReport({
      recipient_email: target,
      include_resolved: includeResolvedInEmail,
    })
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-indigo-600" />
              Email Executive CSV Report
            </DialogTitle>
            <DialogDescription>
              Send an executive summary of remaining unresolved issues with full itemized CSV file attached to your inbox.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">
                Recipient Email Address <span className="text-rose-500">*</span>
              </label>
              <Input
                type="email"
                placeholder="cfo@company.com"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                required
                className="bg-background"
              />
              <p className="text-[11px] text-muted-foreground">
                The email will include total count, at-risk capital, vendor list preview, and attached CSV.
              </p>
            </div>

            <div className="p-3 bg-muted/50 rounded-lg border border-border space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Total Open Discrepancies:</span>
                <span className="font-semibold text-foreground">{data?.open_count ?? 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Overdue &gt; 48 Hours:</span>
                <span className="font-semibold text-rose-600">{data?.overdue_48h_count ?? 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Exposure at Risk:</span>
                <span className="font-semibold text-foreground">
                  ${(data?.total_at_risk_amount ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="includeResolved"
                checked={includeResolvedInEmail}
                onChange={(e) => setIncludeResolvedInEmail(e.target.checked)}
                className="rounded border-border text-indigo-600 focus:ring-indigo-500 cursor-pointer"
              />
              <label htmlFor="includeResolved" className="text-xs text-foreground cursor-pointer">
                Include cleared/resolved records in CSV attachment
              </label>
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isLoading}
              className="cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isLoading}
              className="bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Dispatching Email...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4 mr-2" />
                  Dispatch CSV Report
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
