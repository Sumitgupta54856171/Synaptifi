import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Calendar } from 'lucide-react'
import type { CashFlowForecastPoint, WeeklyCashFlowSummary } from '../../types'

interface CashFlowDrilldownModalProps {
  drilldownPoint: CashFlowForecastPoint | null
  drilldownWeek: WeeklyCashFlowSummary | null
  currency: string
  onClosePoint: () => void
  onCloseWeek: () => void
}

export function CashFlowDrilldownModal({
  drilldownPoint,
  drilldownWeek,
  currency,
  onClosePoint,
  onCloseWeek,
}: CashFlowDrilldownModalProps) {
  const formatCurrency = (val: number | null | undefined) => {
    if (val === null || val === undefined) return '—'
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency === 'INR' ? 'INR' : 'USD',
      minimumFractionDigits: 2,
    }).format(val)
  }

  return (
    <>
      {/* Daily Point Modal */}
      <Dialog open={!!drilldownPoint} onOpenChange={(open) => !open && onClosePoint()}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-cyan-500" />
              Day {drilldownPoint?.day_offset}: {drilldownPoint?.date}
            </DialogTitle>
            <DialogDescription>
              Deterministic audit trace of all transactions and obligations driving this forecast position.
            </DialogDescription>
          </DialogHeader>

          {drilldownPoint && (
            <div className="space-y-4 py-2 text-xs">
              <div className="grid grid-cols-3 gap-2 p-3 bg-muted/40 rounded-lg text-center font-mono">
                <div>
                  <span className="text-[10px] text-muted-foreground">Inflows</span>
                  <div className="font-bold text-emerald-600">
                    +{formatCurrency(drilldownPoint.projected_inflows)}
                  </div>
                </div>
                <div>
                  <span className="text-[10px] text-muted-foreground">Outflows</span>
                  <div className="font-bold text-rose-600">
                    -{formatCurrency(drilldownPoint.projected_outflows)}
                  </div>
                </div>
                <div>
                  <span className="text-[10px] text-muted-foreground">Closing</span>
                  <div className="font-bold text-foreground">
                    {formatCurrency(drilldownPoint.projected_balance)}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <span className="font-semibold text-foreground">
                  Underlying Source Traces ({drilldownPoint.trace_items?.length || 0}):
                </span>
                {drilldownPoint.trace_items && drilldownPoint.trace_items.length > 0 ? (
                  <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
                    {drilldownPoint.trace_items.map((t) => (
                      <div
                        key={t.id}
                        className="p-2.5 rounded-lg border border-border/60 bg-card space-y-1"
                      >
                        <div className="flex justify-between items-center">
                          <span className="font-mono font-semibold text-foreground">
                            {t.source_ref || t.source_type}
                          </span>
                          <span
                            className={`font-mono font-bold ${
                              t.flow_type === 'inflow' ? 'text-emerald-600' : 'text-rose-600'
                            }`}
                          >
                            {t.flow_type === 'inflow' ? '+' : '-'}
                            {formatCurrency(t.amount)}
                          </span>
                        </div>
                        <p className="text-[11px] text-muted-foreground">{t.description}</p>
                        <div className="flex items-center gap-2 text-[10px] text-muted-foreground pt-0.5">
                          <Badge variant="outline" className="text-[9px] py-0">
                            {t.category}
                          </Badge>
                          <Badge variant="outline" className="text-[9px] py-0">
                            {t.confidence} Confidence
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground text-xs">
                    No discrete scheduled events. Follows baseline operational run-rate.
                  </p>
                )}
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={onClosePoint}
              className="cursor-pointer"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Weekly Summary Modal */}
      <Dialog open={!!drilldownWeek} onOpenChange={(open) => !open && onCloseWeek()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Week {drilldownWeek?.week_number} Treasury Breakdown</DialogTitle>
            <DialogDescription>
              {drilldownWeek?.start_date} to {drilldownWeek?.end_date}
            </DialogDescription>
          </DialogHeader>

          {drilldownWeek && (
            <div className="space-y-3 py-2 text-xs">
              <div className="p-3 bg-muted/40 rounded-lg space-y-1.5 font-mono">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Opening Cash:</span>
                  <span className="font-bold">{formatCurrency(drilldownWeek.opening_cash)}</span>
                </div>
                <div className="flex justify-between text-emerald-600">
                  <span>Operating Inflows:</span>
                  <span>+{formatCurrency(drilldownWeek.operating_inflows)}</span>
                </div>
                <div className="flex justify-between text-rose-600">
                  <span>Operating Outflows:</span>
                  <span>-{formatCurrency(drilldownWeek.operating_outflows)}</span>
                </div>
                <div className="flex justify-between border-t border-border pt-1">
                  <span className="font-semibold text-foreground">Closing Cash:</span>
                  <span className="font-bold text-foreground">
                    {formatCurrency(drilldownWeek.closing_cash)}
                  </span>
                </div>
                <div className="flex justify-between text-[11px] text-muted-foreground pt-1">
                  <span>Cash Buffer Target:</span>
                  <span>{formatCurrency(drilldownWeek.cash_buffer)}</span>
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={onCloseWeek}
              className="cursor-pointer"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
