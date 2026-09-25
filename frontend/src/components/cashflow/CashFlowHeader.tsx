import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { TrendingUp, Building2, Download, RefreshCw } from 'lucide-react'

interface CashFlowHeaderProps {
  consolidated: boolean
  loading: boolean
  refreshing: boolean
  hasData: boolean
  onToggleConsolidated: () => void
  onExport: () => void
  onRefresh: () => void
}

export function CashFlowHeader({
  consolidated,
  loading,
  refreshing,
  hasData,
  onToggleConsolidated,
  onExport,
  onRefresh,
}: CashFlowHeaderProps) {
  return (
    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-border/40 pb-5">
      <div className="flex items-start gap-3">
        <div className="p-2.5 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20 shrink-0">
          <TrendingUp className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground flex items-center gap-2 flex-wrap">
            Cash Flow Intelligence &amp; Predictive Treasury
            <Badge
              variant="outline"
              className="border-cyan-500/30 text-cyan-600 dark:text-cyan-400 bg-cyan-500/10 font-mono text-[10px]"
            >
              v2.0 Continuous
            </Badge>
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5 max-w-2xl">
            Deterministic liquidity position, multi-horizon scenario forecasting, 13-week treasury view, and autonomous risk protection.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 mt-2 lg:mt-0">
        {/* Multi-Company Consolidated Toggle */}
        <Button
          variant={consolidated ? 'default' : 'outline'}
          size="sm"
          onClick={onToggleConsolidated}
          className="gap-1.5 h-8 text-xs font-semibold shadow-xs cursor-pointer"
          title="Consolidate cash flows across all legal entities in this organization"
        >
          <Building2 className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{consolidated ? 'Consolidated' : 'Single Entity'}</span>
        </Button>

        {/* Export JSON Audit Button */}
        <Button
          variant="outline"
          size="sm"
          onClick={onExport}
          disabled={!hasData || loading}
          className="gap-1.5 h-8 text-xs font-semibold shadow-xs cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Export</span>
        </Button>

        {/* Refresh Button */}
        <Button
          variant="outline"
          size="sm"
          onClick={onRefresh}
          disabled={refreshing || loading}
          className="gap-1.5 h-8 text-xs font-semibold shadow-xs cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">Sync</span>
        </Button>
      </div>
    </div>
  )
}
