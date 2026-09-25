import { Button } from '@/components/ui/button'
import {
  TrendingUp,
  Calendar,
  Layers,
  ArrowRight,
  AlertTriangle,
  Sparkles,
} from 'lucide-react'

export type CashFlowTabKey =
  | 'forecast'
  | '13w_table'
  | 'classification'
  | 'variance'
  | 'risks'
  | 'ai_cfo'

interface CashFlowNavigationTabsProps {
  activeTab: CashFlowTabKey
  anomaliesCount: number
  onTabChange: (tab: CashFlowTabKey) => void
}

export function CashFlowNavigationTabs({
  activeTab,
  anomaliesCount,
  onTabChange,
}: CashFlowNavigationTabsProps) {
  const tabs = [
    { key: 'forecast' as const, label: 'Forecast & Visuals', icon: TrendingUp, shortLabel: 'Forecast' },
    { key: '13w_table' as const, label: '13-Week Treasury Schedule', icon: Calendar, shortLabel: '13-Week' },
    { key: 'classification' as const, label: 'Cash Flow Classification', icon: Layers, shortLabel: 'Classification' },
    { key: 'variance' as const, label: 'Forecast vs Actual Variance', icon: ArrowRight, shortLabel: 'Variance' },
    { key: 'risks' as const, label: `Liquidity Risks (${anomaliesCount})`, icon: AlertTriangle, shortLabel: 'Risks' },
    { key: 'ai_cfo' as const, label: 'AI CFO Executive Assistant', icon: Sparkles, shortLabel: 'AI CFO' },
  ]

  return (
    <div className="flex items-center gap-1.5 border-b border-border/60 overflow-x-auto pb-1">
      {tabs.map((tab) => {
        const Icon = tab.icon
        const isActive = activeTab === tab.key
        return (
          <Button
            key={tab.key}
            variant={isActive ? 'default' : 'ghost'}
            size="sm"
            onClick={() => onTabChange(tab.key)}
            className={`h-8 px-2 sm:px-3 text-xs font-semibold gap-1.5 shrink-0 rounded-lg cursor-pointer ${
              isActive
                ? 'bg-primary text-primary-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{tab.label}</span>
            <span className="sm:hidden">{tab.shortLabel}</span>
          </Button>
        )
      })}
    </div>
  )
}
