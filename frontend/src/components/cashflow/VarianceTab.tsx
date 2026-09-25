import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card'
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import type { ForecastVariancePoint, CashFlowAccuracyMetrics } from '../../types'

interface VarianceTabProps {
  varianceAnalysis: ForecastVariancePoint[]
  accuracyMetrics?: CashFlowAccuracyMetrics
  currency: string
}

export function VarianceTab({
  varianceAnalysis,
  accuracyMetrics,
  currency,
}: VarianceTabProps) {
  const formatCurrency = (val: number | null | undefined) => {
    if (val === null || val === undefined) return '—'
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency === 'INR' ? 'INR' : 'USD',
      minimumFractionDigits: 2,
    }).format(val)
  }

  return (
    <Card className="shadow-xs">
      <CardHeader className="border-b border-border/40 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <CardTitle className="text-base font-bold text-foreground">
            Forecast vs Actual Variance Analysis
          </CardTitle>
          <CardDescription className="text-xs">
            Continuous backtesting comparing forecasted predictions against cleared bank ledger deposits and disbursements.
          </CardDescription>
        </div>
        {accuracyMetrics && (
          <Badge variant="secondary" className="font-mono text-xs">
            {accuracyMetrics.status === 'sufficient_data'
              ? `Accuracy: ${accuracyMetrics.horizon_30d_accuracy_pct}% (MAPE: ${accuracyMetrics.mape_pct}%)`
              : 'Insufficient historical data'}
          </Badge>
        )}
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Forecast Inflow</TableHead>
                <TableHead className="text-right">Actual Inflow</TableHead>
                <TableHead className="text-right">Inflow Variance</TableHead>
                <TableHead className="text-right">Forecast Outflow</TableHead>
                <TableHead className="text-right">Actual Outflow</TableHead>
                <TableHead className="text-right">Outflow Variance</TableHead>
                <TableHead className="text-right">Net Variance</TableHead>
                <TableHead>Variance Explanation</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {varianceAnalysis.map((v, idx) => (
                <TableRow key={idx}>
                  <TableCell className="font-mono text-xs whitespace-nowrap">{v.period_label}</TableCell>
                  <TableCell className="text-right font-mono text-xs">{formatCurrency(v.forecast_inflow)}</TableCell>
                  <TableCell className="text-right font-mono text-xs font-semibold text-foreground">
                    {formatCurrency(v.actual_inflow)}
                  </TableCell>
                  <TableCell
                    className={`text-right font-mono text-xs ${
                      v.inflow_variance >= 0 ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {v.inflow_variance >= 0 ? '+' : ''}
                    {formatCurrency(v.inflow_variance)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs">{formatCurrency(v.forecast_outflow)}</TableCell>
                  <TableCell className="text-right font-mono text-xs font-semibold text-foreground">
                    {formatCurrency(v.actual_outflow)}
                  </TableCell>
                  <TableCell
                    className={`text-right font-mono text-xs ${
                      v.outflow_variance <= 0 ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {v.outflow_variance >= 0 ? '+' : ''}
                    {formatCurrency(v.outflow_variance)}
                  </TableCell>
                  <TableCell
                    className={`text-right font-mono text-xs font-bold ${
                      v.net_variance >= 0 ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {v.net_variance >= 0 ? '+' : ''}
                    {formatCurrency(v.net_variance)}
                  </TableCell>
                  <TableCell
                    className="text-xs text-muted-foreground max-w-[260px] truncate"
                    title={v.explanation}
                  >
                    {v.explanation}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  )
}
