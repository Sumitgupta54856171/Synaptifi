import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Calendar, SlidersHorizontal, Info } from 'lucide-react'
import type { ScenarioAssumptions } from '../../types'

interface CashFlowControlsProps {
  forecastHorizon: '30' | '60' | '90' | '13w'
  scenario: 'base' | 'conservative' | 'stress' | 'optimistic'
  scenarioAssumptions?: ScenarioAssumptions
  currency: string
  onHorizonChange: (horizon: '30' | '60' | '90' | '13w') => void
  onScenarioChange: (scenario: 'base' | 'conservative' | 'stress' | 'optimistic') => void
}

export function CashFlowControls({
  forecastHorizon,
  scenario,
  scenarioAssumptions,
  currency,
  onHorizonChange,
  onScenarioChange,
}: CashFlowControlsProps) {
  const formatCurrency = (val: number | null | undefined) => {
    if (val === null || val === undefined) return '—'
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency === 'INR' ? 'INR' : 'USD',
      minimumFractionDigits: 2,
    }).format(val)
  }

  return (
    <div className="space-y-3">
      {/* Control Strip */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3 bg-muted/30 border border-border/60 rounded-xl">
        {/* Horizon Selector */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-xs font-semibold text-muted-foreground mr-1 flex items-center gap-1 shrink-0">
            <Calendar className="h-3.5 w-3.5 text-cyan-500" />
            Horizon:
          </span>
          {(['30', '60', '90', '13w'] as const).map((hz) => (
            <Button
              key={hz}
              variant={forecastHorizon === hz ? 'default' : 'ghost'}
              size="sm"
              onClick={() => onHorizonChange(hz)}
              className={`h-7 px-2 sm:px-3 text-xs font-semibold rounded-lg cursor-pointer ${
                forecastHorizon === hz
                  ? 'bg-cyan-600 hover:bg-cyan-700 text-white shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {hz === '13w' ? '13w' : `${hz}d`}
            </Button>
          ))}
        </div>

        {/* Driver-Based Scenario Selector */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-xs font-semibold text-muted-foreground mr-1 flex items-center gap-1 shrink-0">
            <SlidersHorizontal className="h-3.5 w-3.5 text-amber-500" />
            Scenario:
          </span>
          {(['base', 'conservative', 'stress', 'optimistic'] as const).map((sc) => (
            <Button
              key={sc}
              variant={scenario === sc ? 'default' : 'ghost'}
              size="sm"
              onClick={() => onScenarioChange(sc)}
              className={`h-7 px-2 sm:px-2.5 text-xs font-semibold capitalize rounded-lg cursor-pointer ${
                scenario === sc
                  ? sc === 'stress'
                    ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-xs'
                    : sc === 'conservative'
                    ? 'bg-amber-600 hover:bg-amber-700 text-white shadow-xs'
                    : sc === 'optimistic'
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                    : 'bg-cyan-600 hover:bg-cyan-700 text-white shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {sc}
            </Button>
          ))}
        </div>
      </div>

      {/* Scenario Assumptions Callout */}
      {scenarioAssumptions && (
        <div className="px-4 py-3 bg-muted/20 border border-border/50 rounded-xl flex items-start gap-3 text-xs">
          <Info className="h-4 w-4 text-cyan-500 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-foreground uppercase tracking-wider text-[11px]">
                {scenarioAssumptions.scenario_name} Assumptions:
              </span>
              <Badge variant="outline" className="text-[10px] py-0">
                Delay:{' '}
                {scenarioAssumptions.collection_delay_days >= 0
                  ? `+${scenarioAssumptions.collection_delay_days}`
                  : scenarioAssumptions.collection_delay_days}
                d
              </Badge>
              <Badge variant="outline" className="text-[10px] py-0">
                Collections: {Math.round(scenarioAssumptions.collection_realization_rate * 100)}%
              </Badge>
              <Badge variant="outline" className="text-[10px] py-0">
                Opex: {Math.round(scenarioAssumptions.opex_adjustment_rate * 100)}%
              </Badge>
              {scenarioAssumptions.unexpected_expense > 0 && (
                <Badge variant="outline" className="text-[10px] py-0 border-rose-500/30 text-rose-500">
                  Buffer: {formatCurrency(scenarioAssumptions.unexpected_expense)}
                </Badge>
              )}
            </div>
            <p className="text-muted-foreground leading-relaxed text-[11px]">
              {scenarioAssumptions.description}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
