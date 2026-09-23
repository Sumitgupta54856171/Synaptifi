import { useEffect, useState } from 'react'
import {
  Key,
  Webhook,
  Plus,
  Trash2,
  Copy,
  Check,
  Loader2,
} from 'lucide-react'
import {
  fetchApiKeys,
  createApiKey,
  revokeApiKey,
  fetchWebhooks,
  createWebhook,
  deleteWebhook,
} from '../services/api'
import type { ApiKeyItem, WebhookItem } from '../types'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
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
import { cn } from '@/lib/utils'

export function ApiKeysPage() {
  const [activeTab, setActiveTab] = useState<'keys' | 'webhooks'>('keys')
  const [apiKeys, setApiKeys] = useState<ApiKeyItem[]>([])
  const [webhooks, setWebhooks] = useState<WebhookItem[]>([])
  const [loading, setLoading] = useState(true)

  // Create Key Modal
  const [keyModalOpen, setKeyModalOpen] = useState(false)
  const [keyName, setKeyName] = useState('')
  const [keyScopes, setKeyScopes] = useState('read,write')
  const [creatingKey, setCreatingKey] = useState(false)

  // Show Newly Generated Key Modal
  const [newKeyToken, setNewKeyToken] = useState<string | null>(null)
  const [copiedToken, setCopiedToken] = useState(false)

  // Create Webhook Modal
  const [webhookModalOpen, setWebhookModalOpen] = useState(false)
  const [webhookUrl, setWebhookUrl] = useState('')
  const [webhookEvents, setWebhookEvents] = useState('*')
  const [creatingWebhook, setCreatingWebhook] = useState(false)

  const loadData = async () => {
    try {
      setLoading(true)
      const [keysRes, hooksRes] = await Promise.all([
        fetchApiKeys(),
        fetchWebhooks(),
      ])
      setApiKeys(keysRes || [])
      setWebhooks(hooksRes || [])
    } catch (err: any) {
      toast.error('Failed to load API settings: ' + (err.message || 'Unknown error'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!keyName.trim()) {
      toast.error('Key name is required')
      return
    }

    try {
      setCreatingKey(true)
      const res = await createApiKey(keyName.trim(), keyScopes)
      setKeyModalOpen(false)
      setKeyName('')
      if (res.token) {
        setNewKeyToken(res.token)
      }
      toast.success('API Key created successfully')
      await loadData()
    } catch (err: any) {
      toast.error(err.message || 'Failed to generate API key')
    } finally {
      setCreatingKey(false)
    }
  }

  const handleRevokeKey = async (key: ApiKeyItem) => {
    if (!confirm(`Are you sure you want to revoke API key "${key.name}"? This action cannot be undone.`)) {
      return
    }

    try {
      await revokeApiKey(key.id)
      toast.success('API key revoked')
      await loadData()
    } catch (err: any) {
      toast.error(err.message || 'Failed to revoke API key')
    }
  }

  const handleCreateWebhook = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!webhookUrl.trim() || !webhookUrl.startsWith('http')) {
      toast.error('A valid HTTPS endpoint URL is required')
      return
    }

    try {
      setCreatingWebhook(true)
      await createWebhook(webhookUrl.trim(), webhookEvents)
      setWebhookModalOpen(false)
      setWebhookUrl('')
      toast.success('Webhook endpoint registered')
      await loadData()
    } catch (err: any) {
      toast.error(err.message || 'Failed to register webhook')
    } finally {
      setCreatingWebhook(false)
    }
  }

  const handleDeleteWebhook = async (wh: WebhookItem) => {
    if (!confirm(`Are you sure you want to delete webhook for ${wh.url}?`)) {
      return
    }

    try {
      await deleteWebhook(wh.id)
      toast.success('Webhook endpoint deleted')
      await loadData()
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete webhook')
    }
  }

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text)
    setCopiedToken(true)
    toast.success('Copied to clipboard')
    setTimeout(() => setCopiedToken(false), 2500)
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/80 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-indigo-600/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Key className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-foreground">
                Developer APIs & Webhooks
              </h1>
              <p className="text-xs text-muted-foreground">
                Enterprise programmatic access, batch ingestion tokens, and real-time event dispatchers.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {activeTab === 'keys' ? (
            <Button
              onClick={() => setKeyModalOpen(true)}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs h-9 shadow-xs"
            >
              <Plus className="h-4 w-4 mr-1.5" />
              Generate API Key
            </Button>
          ) : (
            <Button
              onClick={() => setWebhookModalOpen(true)}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs h-9 shadow-xs"
            >
              <Plus className="h-4 w-4 mr-1.5" />
              Add Webhook Endpoint
            </Button>
          )}
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="flex items-center gap-2 border-b border-border/80 pb-1">
        <button
          onClick={() => setActiveTab('keys')}
          className={cn(
            'flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all',
            activeTab === 'keys'
              ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 shadow-xs'
              : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
          )}
        >
          <Key className="h-3.5 w-3.5" />
          API Access Tokens
          <Badge variant="secondary" className="text-[10px] ml-1">
            {apiKeys.length}
          </Badge>
        </button>

        <button
          onClick={() => setActiveTab('webhooks')}
          className={cn(
            'flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all',
            activeTab === 'webhooks'
              ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 shadow-xs'
              : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
          )}
        >
          <Webhook className="h-3.5 w-3.5" />
          Outbound Webhooks
          <Badge variant="secondary" className="text-[10px] ml-1">
            {webhooks.length}
          </Badge>
        </button>
      </div>

      {/* Tab 1: API Keys */}
      {activeTab === 'keys' && (
        <div className="space-y-4">
          <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
            <div className="p-4 border-b border-border/80 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-foreground">Active API Keys</h3>
                <p className="text-xs text-muted-foreground">
                  Use bearer tokens to authenticate with <code className="font-mono text-indigo-600 dark:text-indigo-400">/api/v1/*</code> endpoints.
                </p>
              </div>
            </div>

            {loading ? (
              <div className="p-12 flex flex-col items-center justify-center gap-2 text-muted-foreground">
                <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
                <p className="text-xs">Loading API credentials...</p>
              </div>
            ) : apiKeys.length === 0 ? (
              <div className="p-12 text-center text-muted-foreground space-y-2">
                <Key className="h-8 w-8 mx-auto opacity-40" />
                <p className="text-xs font-medium">No API keys created yet.</p>
                <p className="text-[11px]">
                  Generate a key to integrate your ERP, accounting software, or automated pipeline.
                </p>
                <Button
                  size="sm"
                  onClick={() => setKeyModalOpen(true)}
                  className="bg-indigo-600 text-white text-xs mt-2"
                >
                  Generate First Key
                </Button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border/80 bg-muted/40 text-muted-foreground font-semibold">
                      <th className="py-3 px-4">Key Label</th>
                      <th className="py-3 px-4">Token Prefix</th>
                      <th className="py-3 px-4">Authorized Scopes</th>
                      <th className="py-3 px-4">Created Date</th>
                      <th className="py-3 px-4">Last Activity</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {apiKeys.map((key) => (
                      <tr key={key.id} className="hover:bg-muted/30 transition-colors">
                        <td className="py-3 px-4 font-semibold text-foreground">
                          {key.name}
                        </td>

                        <td className="py-3 px-4 font-mono text-[11px] text-muted-foreground">
                          <code className="bg-muted px-1.5 py-0.5 rounded text-foreground">
                            {key.key_prefix}...
                          </code>
                        </td>

                        <td className="py-3 px-4">
                          <div className="flex gap-1">
                            {key.scopes.split(',').map((s) => (
                              <Badge key={s} variant="secondary" className="text-[9px] px-1.5 py-0">
                                {s.trim()}
                              </Badge>
                            ))}
                          </div>
                        </td>

                        <td className="py-3 px-4 text-muted-foreground">
                          {new Date(key.created_at).toLocaleDateString()}
                        </td>

                        <td className="py-3 px-4 text-muted-foreground font-mono text-[11px]">
                          {key.last_used_at ? new Date(key.last_used_at).toLocaleDateString() : 'Never used'}
                        </td>

                        <td className="py-3 px-4 text-right">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleRevokeKey(key)}
                            className="h-7 w-7 text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            title="Revoke Key"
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
      )}

      {/* Tab 2: Webhooks */}
      {activeTab === 'webhooks' && (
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

            {loading ? (
              <div className="p-12 flex flex-col items-center justify-center gap-2 text-muted-foreground">
                <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
                <p className="text-xs">Loading webhook subscriptions...</p>
              </div>
            ) : webhooks.length === 0 ? (
              <div className="p-12 text-center text-muted-foreground space-y-2">
                <Webhook className="h-8 w-8 mx-auto opacity-40" />
                <p className="text-xs font-medium">No webhook endpoints configured.</p>
                <p className="text-[11px]">
                  Receive automatic HTTP POST webhooks when invoices are paid, reconciled, or flagged.
                </p>
                <Button
                  size="sm"
                  onClick={() => setWebhookModalOpen(true)}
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
                            onClick={() => handleDeleteWebhook(wh)}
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
      )}

      {/* Generate API Key Dialog */}
      <Dialog open={keyModalOpen} onOpenChange={setKeyModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Key className="h-5 w-5 text-indigo-600" />
              Generate API Key
            </DialogTitle>
            <DialogDescription>
              Create a programmatic token with access to your financial organization.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateKey} className="space-y-3.5 py-2">
            <div>
              <label className="text-xs font-medium text-foreground block mb-1">
                Key Label / Description *
              </label>
              <Input
                placeholder="e.g. ERP Integration Pipeline"
                value={keyName}
                onChange={(e) => setKeyName(e.target.value)}
                required
                className="text-xs"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-foreground block mb-1">
                Access Scopes
              </label>
              <select
                value={keyScopes}
                onChange={(e) => setKeyScopes(e.target.value)}
                className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                <option value="read,write">Read & Write (Full Automation)</option>
                <option value="read">Read Only (Analytics & Reporting)</option>
                <option value="invoices:write">Invoices Ingestion Only</option>
                <option value="reconciliation:execute">Reconciliation Engine Only</option>
              </select>
            </div>

            <DialogFooter className="pt-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setKeyModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={creatingKey}
                className="bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                {creatingKey ? 'Generating...' : 'Create Key'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Newly Created Key Display Dialog */}
      <Dialog open={!!newKeyToken} onOpenChange={() => setNewKeyToken(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-emerald-600">
              <Check className="h-5 w-5" />
              API Key Generated
            </DialogTitle>
            <DialogDescription>
              Copy this key immediately. For security reasons, it will not be displayed again.
            </DialogDescription>
          </DialogHeader>

          {newKeyToken && (
            <div className="space-y-3 py-2">
              <div className="flex items-center gap-2">
                <Input
                  readOnly
                  value={newKeyToken}
                  className="text-xs font-mono bg-muted select-all"
                />
                <Button
                  size="icon"
                  variant="outline"
                  onClick={() => handleCopy(newKeyToken)}
                  className="shrink-0 h-9 w-9"
                  title="Copy Key"
                >
                  {copiedToken ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
              </div>

              <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-lg text-amber-700 dark:text-amber-300 text-xs">
                Keep this key confidential. Anyone possessing this token can interact with your organization's financial records.
              </div>

              <DialogFooter className="pt-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setNewKeyToken(null)}
                  className="bg-indigo-600 text-white"
                >
                  I have saved this key
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Add Webhook Dialog */}
      <Dialog open={webhookModalOpen} onOpenChange={setWebhookModalOpen}>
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

          <form onSubmit={handleCreateWebhook} className="space-y-3.5 py-2">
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
                onClick={() => setWebhookModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={creatingWebhook}
                className="bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                {creatingWebhook ? 'Registering...' : 'Register Endpoint'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
