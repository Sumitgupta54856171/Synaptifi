import React from 'react'
import { Key, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface ApiKeysHeaderProps {
  activeTab: 'keys' | 'webhooks'
  onOpenCreateModal: () => void
}

export const ApiKeysHeader: React.FC<ApiKeysHeaderProps> = ({
  activeTab,
  onOpenCreateModal,
}) => {
  return (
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
            onClick={onOpenCreateModal}
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs h-9 shadow-xs"
          >
            <Plus className="h-4 w-4 mr-1.5" />
            Generate API Key
          </Button>
        ) : (
          <Button
            onClick={onOpenCreateModal}
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs h-9 shadow-xs"
          >
            <Plus className="h-4 w-4 mr-1.5" />
            Add Webhook Endpoint
          </Button>
        )}
      </div>
    </div>
  )
}
