import React from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowRight, CheckCircle2 } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { Invoice } from '../../types'

interface DashboardCriticalExceptionsProps {
  exceptions: Invoice[]
  exceptionInvoicesCount: number
}

export const DashboardCriticalExceptions: React.FC<DashboardCriticalExceptionsProps> = ({
  exceptions,
  exceptionInvoicesCount,
}) => {
  const formatCurrencyDetailed = (val: number) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
    }).format(val)

  return (
    <Card className="lg:col-span-2 shadow-xs border-border/80 bg-card text-card-foreground flex flex-col justify-between">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap gap-2 items-center justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-rose-500" />
            <CardTitle className="text-sm font-bold">
              Critical exceptions
            </CardTitle>
            <Badge variant="outline" className="text-[10px] border-rose-500/30 text-rose-600 dark:text-rose-400">
              {exceptionInvoicesCount} Pending Resolution
            </Badge>
          </div>
          <Link to="/reconciliation">
            <Button variant="ghost" size="xs" className="text-xs text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 gap-1 font-semibold cursor-pointer">
              <span>Open AI Review Queue</span>
              <ArrowRight className="h-3 w-3" />
            </Button>
          </Link>
        </div>
        <CardDescription className="text-xs">
          Invoices with partial payments or bank discrepancies flagged for human sign-off
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-0">
        {exceptions.length === 0 ? (
          <div className="py-8 text-center flex flex-col items-center justify-center">
            <div className="p-2.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 mb-2">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <p className="text-xs font-semibold text-foreground">Zero Critical Discrepancies</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">All vendor invoices are fully reconciled with bank records.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {exceptions.slice(0, 3).map((exc) => (
              <div
                key={exc.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between p-3 rounded-xl bg-muted/40 border border-border/70 gap-2 text-xs"
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="h-8 w-8 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center font-bold text-xs shrink-0">
                    !
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-foreground">{exc.vendor_name}</span>
                      <span className="font-mono text-muted-foreground">#INV-{exc.id}</span>
                    </div>
                    <p className="text-[11px] text-muted-foreground truncate max-w-sm sm:max-w-md">
                      {exc.reasoning || exc.resolution_notes || 'Discrepancy detected during matching'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 justify-between sm:justify-end shrink-0">
                  <span className="font-bold text-foreground">{formatCurrencyDetailed(exc.amount)}</span>
                  <Link to="/reconciliation">
                    <Button size="xs" variant="outline" className="border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 text-[11px] h-7 px-2 cursor-pointer">
                      Resolve
                    </Button>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
