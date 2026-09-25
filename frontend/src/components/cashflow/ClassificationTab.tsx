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
import type { CashFlowCategoryBreakdown } from '../../types'

interface ClassificationTabProps {
  categoryBreakdown: CashFlowCategoryBreakdown[]
  currency: string
}

export function ClassificationTab({
  categoryBreakdown,
  currency,
}: ClassificationTabProps) {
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
        <CardTitle className="text-base font-bold text-foreground">
          Cash Flow Classification Layer
        </CardTitle>
        <CardDescription className="text-xs">
          Strict multi-tier breakdown across Operating, Investing, Financing, and Unclassified cash flows.
        </CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Category</TableHead>
              <TableHead>Activity Class</TableHead>
              <TableHead className="text-right">Cash Inflow</TableHead>
              <TableHead className="text-right">Cash Outflow</TableHead>
              <TableHead className="text-right">Net Flow</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {categoryBreakdown.map((cat, idx) => (
              <TableRow key={idx}>
                <TableCell className="font-semibold text-xs text-foreground">
                  {cat.category}
                </TableCell>
                <TableCell>
                  <Badge
                    variant="outline"
                    className={`text-[10px] capitalize ${
                      cat.classification === 'operating'
                        ? 'border-blue-500/30 text-blue-600 dark:text-blue-400'
                        : cat.classification === 'investing'
                        ? 'border-purple-500/30 text-purple-600 dark:text-purple-400'
                        : cat.classification === 'financing'
                        ? 'border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                        : 'border-amber-500/30 text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {cat.classification || 'operating'}
                  </Badge>
                </TableCell>
                <TableCell className="text-right font-mono text-xs text-emerald-600 dark:text-emerald-400">
                  {cat.inflow > 0 ? `+${formatCurrency(cat.inflow)}` : '—'}
                </TableCell>
                <TableCell className="text-right font-mono text-xs text-rose-600 dark:text-rose-400">
                  {cat.outflow > 0 ? `-${formatCurrency(cat.outflow)}` : '—'}
                </TableCell>
                <TableCell
                  className={`text-right font-mono text-xs font-bold ${
                    cat.net >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {cat.net >= 0 ? '+' : ''}
                  {formatCurrency(cat.net)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
