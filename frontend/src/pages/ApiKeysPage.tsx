import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import type { ApiKeyItem, WebhookItem } from '../types'
import {
  useApiKeysQuery,
  useWebhooksQuery,
  useCreateApiKeyMutation,
  useRevokeApiKeyMutation,
  useCreateWebhookMutation,
  useDeleteWebhookMutation,
} from '../hooks/useApiKeys'
import {
  ApiKeysHeader,
  ApiTabsSwitcher,
  ApiKeysTable,
  WebhooksTable,
  CreateApiKeyModal,
  CreatedKeyTokenModal,
  CreateWebhookModal,
} from '../components/apiKeys'

export function ApiKeysPage() {
  const [activeTab, setActiveTab] = useState<'keys' | 'webhooks'>('keys')
  const [keyModalOpen, setKeyModalOpen] = useState(false)
  const [webhookModalOpen, setWebhookModalOpen] = useState(false)
  const [newKeyToken, setNewKeyToken] = useState<string | null>(null)

  const { data: keysRes, isLoading: keysLoading } = useApiKeysQuery()
  const { data: webhooksRes, isLoading: webhooksLoading } = useWebhooksQuery()

  const createApiKeyMutation = useCreateApiKeyMutation()
  const revokeApiKeyMutation = useRevokeApiKeyMutation()
  const createWebhookMutation = useCreateWebhookMutation()
  const deleteWebhookMutation = useDeleteWebhookMutation()

  const apiKeys = keysRes || []
  const webhooks = webhooksRes || []
  const loading = keysLoading || webhooksLoading

  const handleCreateKey = async (data: { name: string; scopes: string }) => {
    const res = await createApiKeyMutation.mutateAsync(data)
    setKeyModalOpen(false)
    if (res?.token) {
      setNewKeyToken(res.token)
    }
  }

  const handleRevokeKey = async (key: ApiKeyItem) => {
    if (
      !confirm(
        `Are you sure you want to revoke API key "${key.name}"? This action cannot be undone.`
      )
    ) {
      return
    }
    await revokeApiKeyMutation.mutateAsync(key.id)
  }

  const handleCreateWebhook = async (data: { url: string; events: string }) => {
    await createWebhookMutation.mutateAsync(data)
    setWebhookModalOpen(false)
  }

  const handleDeleteWebhook = async (wh: WebhookItem) => {
    if (!confirm(`Are you sure you want to delete webhook for ${wh.url}?`)) {
      return
    }
    await deleteWebhookMutation.mutateAsync(wh.id)
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <ApiKeysHeader
        activeTab={activeTab}
        onOpenCreateModal={() =>
          activeTab === 'keys' ? setKeyModalOpen(true) : setWebhookModalOpen(true)
        }
      />

      <ApiTabsSwitcher
        activeTab={activeTab}
        onTabChange={setActiveTab}
        keysCount={apiKeys.length}
        webhooksCount={webhooks.length}
      />

      {loading ? (
        <div className="p-12 flex flex-col items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
          <p className="text-xs">Loading developer configurations...</p>
        </div>
      ) : activeTab === 'keys' ? (
        <ApiKeysTable
          apiKeys={apiKeys}
          onRevokeKey={handleRevokeKey}
          onOpenCreateModal={() => setKeyModalOpen(true)}
        />
      ) : (
        <WebhooksTable
          webhooks={webhooks}
          onDeleteWebhook={handleDeleteWebhook}
          onOpenCreateModal={() => setWebhookModalOpen(true)}
        />
      )}

      <CreateApiKeyModal
        open={keyModalOpen}
        onOpenChange={setKeyModalOpen}
        onSubmit={handleCreateKey}
        isLoading={createApiKeyMutation.isPending}
      />

      <CreatedKeyTokenModal
        token={newKeyToken}
        onClose={() => setNewKeyToken(null)}
      />

      <CreateWebhookModal
        open={webhookModalOpen}
        onOpenChange={setWebhookModalOpen}
        onSubmit={handleCreateWebhook}
        isLoading={createWebhookMutation.isPending}
      />
    </div>
  )
}
export default ApiKeysPage
