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
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { AlertTriangle } from 'lucide-react'
import type { WeeklyCashFlowSummary } from '../../types'

interface TreasuryScheduleTabProps {
  weeklyForecast: WeeklyCashFlowSummary[]
  currency: string
  onDrilldownWeek: (week: WeeklyCashFlowSummary) => void
}

export function TreasuryScheduleTab({
  weeklyForecast,
  currency,
  onDrilldownWeek,
}: TreasuryScheduleTabProps) {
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
      <CardHeader className="border-b border-border/40 p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
              13-Week Rolling Cash Flow Schedule
              <Badge variant="secondary" className="font-mono text-xs">
                {weeklyForecast.length} Weeks Active
              </Badge>
            </CardTitle>
            <CardDescription className="text-xs">
              Standard treasury planning model showing opening cash, operating flows, net variance, and buffer surplus/deficit per week.
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-[60px] sm:w-[80px] text-xs">Week</TableHead>
                <TableHead className="text-xs">Dates</TableHead>
                <TableHead className="text-right text-xs hidden sm:table-cell">Opening Cash</TableHead>
                <TableHead className="text-right text-xs hidden md:table-cell">Operating Inflows</TableHead>
                <TableHead className="text-right text-xs hidden md:table-cell">Operating Outflows</TableHead>
                <TableHead className="text-right text-xs">Net Flow</TableHead>
                <TableHead className="text-right text-xs">Closing Cash</TableHead>
                <TableHead className="text-right text-xs hidden lg:table-cell">Cash Buffer</TableHead>
                <TableHead className="text-center text-xs hidden xl:table-cell">Buffer Status</TableHead>
                <TableHead className="text-right text-xs">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {weeklyForecast.map((w) => (
                <TableRow key={w.week_number} className="hover:bg-muted/40 transition-colors">
                  <TableCell className="font-mono font-bold text-xs">W{w.week_number}</TableCell>
                  <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                    {w.start_date.slice(5)} to {w.end_date.slice(5)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs hidden sm:table-cell">
                    {formatCurrency(w.opening_cash)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400 hidden md:table-cell">
                    +{formatCurrency(w.operating_inflows)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs font-semibold text-rose-600 dark:text-rose-400 hidden md:table-cell">
                    -{formatCurrency(w.operating_outflows)}
                  </TableCell>
                  <TableCell
                    className={`text-right font-mono text-xs font-bold ${
                      w.net_cash_flow >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {w.net_cash_flow >= 0 ? '+' : ''}
                    {formatCurrency(w.net_cash_flow)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs font-bold text-foreground">
                    {formatCurrency(w.closing_cash)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs text-muted-foreground hidden lg:table-cell">
                    {formatCurrency(w.cash_buffer)}
                  </TableCell>
                  <TableCell className="text-center hidden xl:table-cell">
                    {w.is_buffer_breached ? (
                      <Badge variant="destructive" className="text-[10px] gap-1">
                        <AlertTriangle className="h-2.5 w-2.5" /> Deficit{' '}
                        {formatCurrency(Math.abs(w.buffer_surplus_deficit))}
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="border-emerald-500/30 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 text-[10px]"
                      >
                        Surplus +{formatCurrency(w.buffer_surplus_deficit)}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs cursor-pointer"
                      onClick={() => onDrilldownWeek(w)}
                    >
                      Drill Down
                    </Button>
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
