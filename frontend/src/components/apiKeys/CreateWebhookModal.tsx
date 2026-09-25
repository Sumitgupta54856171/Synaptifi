import React, { useState } from 'react'
import { Webhook } from 'lucide-react'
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

interface CreateWebhookModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (data: { url: string; events: string }) => Promise<void>
  isLoading: boolean
}

export const CreateWebhookModal: React.FC<CreateWebhookModalProps> = ({
  open,
  onOpenChange,
  onSubmit,
  isLoading,
}) => {
  const [webhookUrl, setWebhookUrl] = useState('')
  const [webhookEvents, setWebhookEvents] = useState('*')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!webhookUrl.trim() || !webhookUrl.startsWith('http')) {
      toast.error('A valid HTTPS endpoint URL is required')
      return
    }

    await onSubmit({
      url: webhookUrl.trim(),
      events: webhookEvents,
    })

    setWebhookUrl('')
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Webhook className="h-5 w-5 text-indigo-600" />
            Register Webhook Endpoint
          </DialogTitle>
          <DialogDescription>
            Enter a secure HTTPS endpoint to receive event updates.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3.5 py-2">
          <div>
            <label className="text-xs font-medium text-foreground block mb-1">
              Endpoint URL *
            </label>
            <Input
              placeholder="https://api.yourcompany.com/webhooks/synaptifi"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              required
              className="text-xs font-mono"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-foreground block mb-1">
              Events Subscription
            </label>
            <select
              value={webhookEvents}
              onChange={(e) => setWebhookEvents(e.target.value)}
              className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="*">All Events (*)</option>
              <option value="invoice.created,invoice.paid">Invoice Lifecycle Only</option>
              <option value="reconciliation.completed">Reconciliations Only</option>
              <option value="alert.escalated_48h">48h Escalation Alerts Only</option>
            </select>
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
              {isLoading ? 'Registering...' : 'Register Endpoint'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
