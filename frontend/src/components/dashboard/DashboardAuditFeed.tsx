import React from 'react'
import { Link } from 'react-router-dom'
import { Clock, ExternalLink } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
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
import type { Invoice } from '../../types'

interface DashboardAuditFeedProps {
  recentActivities: Invoice[]
}

export const DashboardAuditFeed: React.FC<DashboardAuditFeedProps> = ({
  recentActivities,
}) => {
  const formatCurrencyDetailed = (val: number) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
    }).format(val)

  return (
    <Card className="shadow-xs border-border/80 bg-card text-card-foreground">
      <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <CardTitle className="text-sm font-bold flex items-center gap-2">
            <Clock className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            Live Audit Trail & Reconciliation Feed
          </CardTitle>
          <CardDescription className="text-xs">
            Chronological log of recent invoice processing, matching events, and compliance resolutions
          </CardDescription>
        </div>
        <Link to="/history">
          <Button variant="outline" size="sm" className="text-xs h-8 gap-1.5 cursor-pointer">
            <span>View Full Audit History</span>
            <ExternalLink className="h-3 w-3" />
          </Button>
        </Link>
      </CardHeader>

      <CardContent className="p-0">
        <div className="overflow-x-auto border-t border-border">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-24">Invoice</TableHead>
                <TableHead>Vendor & Remittance</TableHead>
                <TableHead className="w-32">Amount</TableHead>
                <TableHead className="w-28">Due Date</TableHead>
                <TableHead className="w-36">Status</TableHead>
                <TableHead>System & Audit Notes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentActivities.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground text-xs">
                    No recent invoice records available
                  </TableCell>
                </TableRow>
              ) : (
                recentActivities.map((item) => (
                  <TableRow key={item.id} className="hover:bg-muted/40 text-xs">
                    <TableCell className="font-mono font-semibold">
                      {item.invoice_number || ('INV-' + String(item.id).padStart(4, '0'))}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-semibold text-foreground">{item.vendor_name}</span>
                        <span className="text-[10px] text-muted-foreground font-mono">
                          {item.vendor_email || 'Direct ERP Invoice'}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="font-semibold text-foreground">
                      {formatCurrencyDetailed(item.amount)}
                    </TableCell>
                    <TableCell className="font-mono text-muted-foreground">
                      {item.due_date}
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={
                          item.status === 'paid'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                            : item.status === 'exception_human_review'
                            ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
                            : item.status === 'rejected'
                            ? 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30'
                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                        }
                      >
                        {item.status === 'paid'
                          ? 'Paid'
                          : item.status === 'exception_human_review'
                          ? 'Review Exception'
                          : item.status === 'rejected'
                          ? 'Rejected'
                          : 'Pending'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-[11px] truncate max-w-xs">
                      {item.reasoning || item.resolution_notes || (item.status === 'paid' ? 'Auto-matched with bank ledger credit' : 'Awaiting reconciliation run')}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  )
}
