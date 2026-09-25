import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Zap } from 'lucide-react'
import type { CashFlowAnomaly } from '../../types'

interface LiquidityRisksTabProps {
  anomalies: CashFlowAnomaly[]
  currency: string
}

export function LiquidityRisksTab({
  anomalies,
  currency,
}: LiquidityRisksTabProps) {
  const formatCurrency = (val: number | null | undefined) => {
    if (val === null || val === undefined) return '—'
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency === 'INR' ? 'INR' : 'USD',
      minimumFractionDigits: 2,
    }).format(val)
  }

  return (
    <div className="space-y-4">
      <div className="p-4 bg-muted/20 border border-border/50 rounded-xl flex items-center justify-between text-xs">
        <div>
          <span className="font-semibold text-foreground">Continuous Liquidity Guard:</span>
          <p className="text-muted-foreground mt-0.5">
            Deterministic detection evaluating reserve breaches, overdraft risks, vendor concentration, unusual outflows, and runway constraints.
          </p>
        </div>
        <Badge variant="outline" className="border-cyan-500/30 text-cyan-600 dark:text-cyan-400">
          12 Active Safeguards
        </Badge>
      </div>

      <div className="grid grid-cols-1 gap-3.5">
        {anomalies.map((anomaly) => (
          <Card
            key={anomaly.id}
            className={`border shadow-xs ${
              anomaly.severity === 'critical'
                ? 'border-rose-500/40 bg-rose-50/20 dark:bg-rose-950/10'
                : anomaly.severity === 'warning'
                ? 'border-amber-500/40 bg-amber-50/20 dark:bg-amber-950/10'
                : anomaly.severity === 'success'
                ? 'border-emerald-500/40 bg-emerald-50/20 dark:bg-emerald-950/10'
                : 'border-border'
            }`}
          >
            <CardContent className="p-4 sm:p-5 flex flex-col md:flex-row md:items-start justify-between gap-4">
              <div className="space-y-2 flex-1">
                <div className="flex items-center gap-2">
                  <Badge
                    variant={
                      anomaly.severity === 'critical'
                        ? 'destructive'
                        : anomaly.severity === 'warning'
                        ? 'default'
                        : 'secondary'
                    }
                    className="text-[10px] uppercase font-mono"
                  >
                    {anomaly.severity}
                  </Badge>
                  <h4 className="font-bold text-sm text-foreground">{anomaly.title}</h4>
                </div>

                <p className="text-xs text-muted-foreground leading-relaxed">
                  {anomaly.description}
                </p>

                {anomaly.evidence && (
                  <div className="p-2 rounded-md bg-muted/50 text-[11px] text-foreground font-mono">
                    Evidence: {anomaly.evidence}
                  </div>
                )}

                <div className="flex items-center gap-1.5 text-xs text-primary font-medium">
                  <Zap className="h-3.5 w-3.5 text-cyan-500 shrink-0" />
                  <span>Recommended Action: {anomaly.recommended_action}</span>
                </div>
              </div>

              {anomaly.affected_amount ? (
                <div className="text-right shrink-0">
                  <span className="text-[10px] uppercase font-medium text-muted-foreground">
                    Impact Amount
                  </span>
                  <div className="text-lg font-bold font-mono text-foreground">
                    {formatCurrency(anomaly.affected_amount)}
                  </div>
                  {anomaly.affected_date && (
                    <span className="text-[10px] text-muted-foreground">
                      Due: {anomaly.affected_date}
                    </span>
                  )}
                </div>
              ) : null}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
