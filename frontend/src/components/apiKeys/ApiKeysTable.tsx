import React from 'react'
import { Key, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { ApiKeyItem } from '../../types'

interface ApiKeysTableProps {
  apiKeys: ApiKeyItem[]
  onRevokeKey: (key: ApiKeyItem) => void
  onOpenCreateModal: () => void
}

export const ApiKeysTable: React.FC<ApiKeysTableProps> = ({
  apiKeys,
  onRevokeKey,
  onOpenCreateModal,
}) => {
  return (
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

        {apiKeys.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground space-y-2">
            <Key className="h-8 w-8 mx-auto opacity-40" />
            <p className="text-xs font-medium">No API keys created yet.</p>
            <p className="text-[11px]">
              Generate a key to integrate your ERP, accounting software, or automated pipeline.
            </p>
            <Button
              size="sm"
              onClick={onOpenCreateModal}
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
                        onClick={() => onRevokeKey(key)}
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
  )
}
