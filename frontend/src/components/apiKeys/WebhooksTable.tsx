import React from 'react'
import { Webhook, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { WebhookItem } from '../../types'

interface WebhooksTableProps {
  webhooks: WebhookItem[]
  onDeleteWebhook: (wh: WebhookItem) => void
  onOpenCreateModal: () => void
}

export const WebhooksTable: React.FC<WebhooksTableProps> = ({
  webhooks,
  onDeleteWebhook,
  onOpenCreateModal,
}) => {
  return (
    <div className="space-y-4">
      <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
        <div className="p-4 border-b border-border/80 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-foreground">Configured Webhook Subscriptions</h3>
            <p className="text-xs text-muted-foreground">
              Payloads are signed with HMAC-SHA256 headers (<code className="font-mono text-[11px]">X-Synaptifi-Signature</code>).
            </p>
          </div>
        </div>

        {webhooks.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground space-y-2">
            <Webhook className="h-8 w-8 mx-auto opacity-40" />
            <p className="text-xs font-medium">No webhook endpoints configured.</p>
            <p className="text-[11px]">
              Receive automatic HTTP POST webhooks when invoices are paid, reconciled, or flagged.
            </p>
            <Button
              size="sm"
              onClick={onOpenCreateModal}
              className="bg-indigo-600 text-white text-xs mt-2"
            >
              Add Webhook URL
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border/80 bg-muted/40 text-muted-foreground font-semibold">
                  <th className="py-3 px-4">Endpoint Destination</th>
                  <th className="py-3 px-4">Subscribed Events</th>
                  <th className="py-3 px-4">Signing Secret</th>
                  <th className="py-3 px-4">Created Date</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {webhooks.map((wh) => (
                  <tr key={wh.id} className="hover:bg-muted/30 transition-colors">
                    <td className="py-3 px-4 font-mono font-medium text-foreground">
                      {wh.url}
                    </td>

                    <td className="py-3 px-4">
                      <Badge variant="outline" className="text-[10px] font-mono">
                        {wh.events}
                      </Badge>
                    </td>

                    <td className="py-3 px-4 font-mono text-[11px] text-muted-foreground">
                      <code className="bg-muted px-1.5 py-0.5 rounded">
                        {wh.secret.substring(0, 10)}••••
                      </code>
                    </td>

                    <td className="py-3 px-4 text-muted-foreground">
                      {new Date(wh.created_at).toLocaleDateString()}
                    </td>

                    <td className="py-3 px-4 text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => onDeleteWebhook(wh)}
                        className="h-7 w-7 text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        title="Delete Webhook"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
