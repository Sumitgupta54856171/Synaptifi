import React from 'react'
import {
  Clock,
  CheckCircle2,
  Send,
  Loader2,
} from 'lucide-react'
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
import type { AlertIssueItem } from '../../types'

interface AlertsTableProps {
  issues: AlertIssueItem[]
  loading: boolean
  escalatingId: number | null
  onEscalate48h: (issue: AlertIssueItem) => void
  onOpenResolveModal: (issue: AlertIssueItem) => void
}

export const AlertsTable: React.FC<AlertsTableProps> = ({
  issues,
  loading,
  escalatingId,
  onEscalate48h,
  onOpenResolveModal,
}) => {
  return (
    <Card className="border-border shadow-xs">
      <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <CardTitle className="text-base font-semibold">Active Discrepancy &amp; Return Follow-ups</CardTitle>
          <CardDescription className="text-xs">
            Showing {issues.length} invoices matching current criteria.
          </CardDescription>
        </div>
        {issues.length > 0 && (
          <Badge variant="outline" className="font-mono text-xs">
            {issues.length} records
          </Badge>
        )}
      </CardHeader>
      <CardContent className="p-0">
        {loading ? (
          <div className="py-16 text-center text-muted-foreground flex flex-col items-center gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
            <p className="text-sm">Scanning database for unresolved invoice issues...</p>
          </div>
        ) : issues.length === 0 ? (
          <div className="py-16 text-center text-muted-foreground flex flex-col items-center gap-2">
            <CheckCircle2 className="h-10 w-10 text-emerald-500" />
            <p className="text-sm font-medium text-foreground">No Discrepancies Found</p>
            <p className="text-xs max-w-sm text-muted-foreground">
              All invoices matching this view are either reconciled or within acceptable operating parameters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead className="w-24 sm:w-28 font-semibold text-xs">Invoice #</TableHead>
                  <TableHead className="font-semibold text-xs">Vendor &amp; Contact</TableHead>
                  <TableHead className="font-semibold text-xs">Amount</TableHead>
                  <TableHead className="font-semibold text-xs hidden sm:table-cell">Due Date</TableHead>
                  <TableHead className="font-semibold text-xs hidden md:table-cell">Hours Open</TableHead>
                  <TableHead className="font-semibold text-xs">48h Status</TableHead>
                  <TableHead className="font-semibold text-xs hidden lg:table-cell">Issue Reasoning</TableHead>
                  <TableHead className="text-right font-semibold text-xs">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {issues.map((issue) => {
                  const isResolved = issue.status === 'paid'
                  return (
                    <TableRow
                      key={issue.id}
                      className={issue.is_overdue_48h ? 'bg-rose-500/5 dark:bg-rose-500/10' : undefined}
                    >
                      <TableCell className="font-mono text-xs font-semibold text-foreground">
                        {issue.invoice_number || ('INV-' + String(issue.invoice_id).padStart(4, '0'))}
                      </TableCell>
                      <TableCell>
                        <div className="font-medium text-foreground text-sm">{issue.vendor_name}</div>
                        <div className="text-xs text-muted-foreground">{issue.vendor_email || 'No email registered'}</div>
                      </TableCell>
                      <TableCell className="font-mono font-semibold text-sm text-foreground">
                        ${issue.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap hidden sm:table-cell">
                        {issue.due_date}
                      </TableCell>
                      <TableCell className="text-xs font-medium hidden md:table-cell">
                        <span className="flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                          {issue.hours_open}h
                        </span>
                      </TableCell>
                      <TableCell>
                        {isResolved ? (
                          <Badge variant="outline" className="text-emerald-600 border-emerald-500/30 bg-emerald-500/10 text-xs">
                            Resolved
                          </Badge>
                        ) : issue.is_overdue_48h ? (
                          <Badge variant="destructive" className="text-xs font-semibold animate-pulse">
                            Overdue &gt; 48h
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-amber-600 border-amber-500/30 bg-amber-500/10 text-xs">
                            Within 48h
                          </Badge>
                        )}
                        {issue.escalated_48h && (
                          <div className="text-[10px] text-indigo-600 dark:text-indigo-400 font-medium mt-1">
                            ✓ 48h Escalated
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="max-w-xs text-xs text-muted-foreground hidden lg:table-cell">
                        <p className="truncate" title={issue.issue_description}>
                          {issue.issue_description}
                        </p>
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {!isResolved && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => onEscalate48h(issue)}
                              disabled={escalatingId === issue.invoice_id}
                              className="text-xs h-7 px-2.5 text-amber-600 hover:text-amber-700 hover:bg-amber-50 dark:hover:bg-amber-950/30 cursor-pointer"
                              title="Send 48-hour return follow-up email to vendor"
                            >
                              {escalatingId === issue.invoice_id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                              ) : (
                                <Send className="h-3.5 w-3.5 mr-1" />
                              )}
                              <span className="hidden sm:inline">48h Follow-up</span>
                            </Button>
                          )}

                          {!isResolved ? (
                            <Button
                              size="sm"
                              onClick={() => onOpenResolveModal(issue)}
                              className="text-xs h-7 px-2.5 bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                              <span className="hidden sm:inline">Resolve</span>
                            </Button>
                          ) : (
                            <span className="text-xs text-emerald-600 font-medium">Cleared</span>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
