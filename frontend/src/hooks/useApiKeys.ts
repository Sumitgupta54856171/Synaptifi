import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  fetchApiKeys,
  createApiKey,
  revokeApiKey,
  fetchWebhooks,
  createWebhook,
  deleteWebhook,
} from '../services/api'
import { toast } from 'sonner'

export function useApiKeysQuery() {
  return useQuery({
    queryKey: ['apiKeys'],
    queryFn: () => fetchApiKeys(),
  })
}

export function useWebhooksQuery() {
  return useQuery({
    queryKey: ['webhooks'],
    queryFn: () => fetchWebhooks(),
  })
}

export function useCreateApiKeyMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ name, scopes }: { name: string; scopes: string }) =>
      createApiKey(name, scopes),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['apiKeys'] })
      toast.success('API Key created successfully')
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to generate API key')
    },
  })
}

export function useRevokeApiKeyMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (keyId: number) => revokeApiKey(keyId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['apiKeys'] })
      toast.success('API key revoked')
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to revoke API key')
    },
  })
}

export function useCreateWebhookMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ url, events }: { url: string; events: string }) =>
      createWebhook(url, events),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['webhooks'] })
      toast.success('Webhook endpoint registered')
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to register webhook')
    },
  })
}

export function useDeleteWebhookMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (webhookId: number) => deleteWebhook(webhookId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['webhooks'] })
      toast.success('Webhook endpoint deleted')
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to delete webhook')
    },
  })
}
