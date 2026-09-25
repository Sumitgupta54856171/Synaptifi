import React, { useState } from 'react'
import { CheckCircle2, XCircle, Loader2 } from 'lucide-react'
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
import type { AlertIssueItem } from '../../types'

interface ResolveIssueModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  selectedIssue: AlertIssueItem | null
  onResolve: (data: { invoiceId: number; action: 'paid' | 'rejected'; notes?: string }) => Promise<void>
  isLoading: boolean
}

export const ResolveIssueModal: React.FC<ResolveIssueModalProps> = ({
  open,
  onOpenChange,
  selectedIssue,
  onResolve,
  isLoading,
}) => {
  const [resolveAction, setResolveAction] = useState<'paid' | 'rejected'>('paid')
  const [resolveNotes, setResolveNotes] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedIssue) return

    await onResolve({
      invoiceId: selectedIssue.invoice_id,
      action: resolveAction,
      notes: resolveNotes.trim() || undefined,
    })

    onOpenChange(false)
    setResolveNotes('')
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              Resolve Issue for Invoice {selectedIssue?.invoice_number || ('INV-' + String(selectedIssue?.invoice_id).padStart(4, '0'))}
            </DialogTitle>
            <DialogDescription>
              Vendor: <strong>{selectedIssue?.vendor_name}</strong> &bull; Amount:{' '}
              <strong>${selectedIssue?.amount.toFixed(2)}</strong>
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">Target Status</label>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant={resolveAction === 'paid' ? 'default' : 'outline'}
                  onClick={() => setResolveAction('paid')}
                  className={
                    resolveAction === 'paid'
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                      : 'cursor-pointer'
                  }
                >
                  <CheckCircle2 className="h-4 w-4 mr-1.5" />
                  Mark as Paid
                </Button>
                <Button
                  type="button"
                  variant={resolveAction === 'rejected' ? 'default' : 'outline'}
                  onClick={() => setResolveAction('rejected')}
                  className={
                    resolveAction === 'rejected'
                      ? 'bg-rose-600 hover:bg-rose-700 text-white cursor-pointer'
                      : 'cursor-pointer'
                  }
                >
                  <XCircle className="h-4 w-4 mr-1.5" />
                  Reject Invoice
                </Button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">
                Resolution Audit Note <span className="text-muted-foreground">(optional)</span>
              </label>
              <Input
                placeholder="e.g. Bank statement manual cross-check verified on 2026-09-14"
                value={resolveNotes}
                onChange={(e) => setResolveNotes(e.target.value)}
                className="bg-background"
              />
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
                  Saving...
                </>
              ) : (
                'Confirm Resolution'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
