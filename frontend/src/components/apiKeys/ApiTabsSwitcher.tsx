import React from 'react'
import { Key, Webhook } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

interface ApiTabsSwitcherProps {
  activeTab: 'keys' | 'webhooks'
  onTabChange: (tab: 'keys' | 'webhooks') => void
  keysCount: number
  webhooksCount: number
}

export const ApiTabsSwitcher: React.FC<ApiTabsSwitcherProps> = ({
  activeTab,
  onTabChange,
  keysCount,
  webhooksCount,
}) => {
  return (
    <div className="flex items-center gap-2 border-b border-border/80 pb-1">
      <button
        onClick={() => onTabChange('keys')}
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
          {keysCount}
        </Badge>
      </button>

      <button
        onClick={() => onTabChange('webhooks')}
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
          {webhooksCount}
        </Badge>
      </button>
    </div>
  )
}
