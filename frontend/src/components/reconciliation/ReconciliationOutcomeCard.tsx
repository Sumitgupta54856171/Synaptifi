import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Bot } from 'lucide-react'
import type { ReconciliationResponse } from '../../types'

interface ReconciliationOutcomeCardProps {
  lastReconResult: ReconciliationResponse | null
  onDismiss: () => void
}

export function ReconciliationOutcomeCard({
  lastReconResult,
  onDismiss,
}: ReconciliationOutcomeCardProps) {
  if (!lastReconResult || !lastReconResult.details || lastReconResult.details.length === 0) {
    return null
  }

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val)

  return (
    <Card className="border-border bg-card text-card-foreground shadow-xs">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <Bot className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-foreground">
              Latest AI Reconciliation Outcome Details
            </CardTitle>
          </div>
          <Button
            variant="ghost"
            size="xs"
            onClick={onDismiss}
            className="text-xs text-muted-foreground hover:text-foreground cursor-pointer"
          >
            Dismiss
          </Button>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="space-y-1.5">
          {lastReconResult.details.map((item) => (
            <div
              key={item.invoice_id}
              className="flex flex-col sm:flex-row sm:items-center justify-between text-xs p-2.5 rounded-lg bg-muted/40 border border-border/80 gap-2"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono font-semibold text-foreground">
                  {item.invoice_number || `INV-${String(item.invoice_id).padStart(4, '0')}`}
                </span>
                <span className="font-medium text-foreground">{item.vendor_name}</span>
                <span className="text-foreground font-semibold">{formatCurrency(item.amount)}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 justify-between sm:justify-end">
                <span className="text-[11px] text-muted-foreground break-all max-w-xs">
                  {item.notes}
                </span>
                <Badge
                  className={
                    item.status === 'paid'
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  }
                >
                  {item.status === 'paid' ? 'Auto-Paid' : item.status === 'partial_payment' ? 'Partial' : 'Flagged Exception'}
                </Badge>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
