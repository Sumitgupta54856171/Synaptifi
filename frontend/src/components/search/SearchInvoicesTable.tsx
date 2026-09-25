import React from 'react'
import { Link } from 'react-router-dom'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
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
import { FileText, Flame, ExternalLink } from 'lucide-react'
import type { AISearchInvoiceItem } from '../../types'

interface SearchInvoicesTableProps {
  invoices: AISearchInvoiceItem[]
  expandedInvoiceId: number | null
  onToggleExpand: (id: number) => void
}

export function SearchInvoicesTable({
  invoices,
  expandedInvoiceId,
  onToggleExpand,
}: SearchInvoicesTableProps) {
  if (!invoices || invoices.length === 0) return null

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val)

  return (
    <Card className="border-border/60 shadow-xs">
      <CardHeader className="py-3 px-5 border-b border-border/40">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <FileText className="h-4 w-4 text-primary" />
            Matching Invoice Records ({invoices.length})
          </CardTitle>
          <Link
            to="/invoices"
            className="text-xs text-primary font-medium hover:underline flex items-center gap-1"
          >
            Manage Invoices <ExternalLink className="h-3 w-3" />
          </Link>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/40 text-xs">
              <TableRow>
                <TableHead className="w-24 text-center">Invoice #</TableHead>
                <TableHead>Vendor Name</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Matched Ledger</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="text-xs">
              {invoices.map((inv: AISearchInvoiceItem) => {
                const isExpanded = expandedInvoiceId === inv.id
                return (
                  <React.Fragment key={inv.id}>
                    <TableRow className="hover:bg-muted/30">
                      <TableCell className="text-center font-mono font-medium text-foreground">
                        {inv.invoice_number || `INV-${String(inv.id).padStart(4, '0')}`}
                      </TableCell>
                      <TableCell className="font-semibold text-foreground">{inv.vendor_name}</TableCell>
                      <TableCell className="text-right font-mono font-medium text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(inv.amount)}
                      </TableCell>
                      <TableCell className="font-mono text-muted-foreground">{inv.due_date}</TableCell>
                      <TableCell>
                        {inv.status === 'paid' && (
                          <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30">
                            Approved &amp; Paid
                          </Badge>
                        )}
                        {inv.status === 'pending' && (
                          <Badge
                            variant="outline"
                            className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30"
                          >
                            Pending Approval
                          </Badge>
                        )}
                        {inv.status === 'exception_human_review' && (
                          <Badge className="bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30 flex items-center gap-1 w-fit">
                            <Flame className="h-3 w-3" />
                            Fire / Exception
                          </Badge>
                        )}
                        {inv.status === 'rejected' && (
                          <Badge variant="secondary" className="text-muted-foreground">
                            Rejected
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-[11px]">
                        {inv.matched_ledger_id ? (
                          <span className="text-emerald-600 font-medium">
                            TXN-{String(inv.matched_ledger_id).padStart(4, '0')}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">Unmatched</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 text-xs cursor-pointer"
                          onClick={() => onToggleExpand(inv.id)}
                        >
                          {isExpanded ? 'Hide Details' : 'View Audit'}
                        </Button>
                      </TableCell>
                    </TableRow>

                    {/* Expanded Audit Row */}
                    {isExpanded && (
                      <TableRow className="bg-muted/20">
                        <TableCell colSpan={7} className="p-4 space-y-2">
                          <div className="text-xs space-y-1 bg-background p-3 rounded-lg border border-border/60">
                            <p className="font-semibold text-foreground">
                              AI Reasoning &amp; Resolution Trail:
                            </p>
                            <p className="text-muted-foreground">
                              {inv.reasoning ||
                                inv.resolution_notes ||
                                'Standard automated reconciliation.'}
                            </p>
                            {inv.vendor_email && (
                              <p className="text-[11px] text-muted-foreground">
                                Vendor Contact:{' '}
                                <span className="font-mono text-foreground">{inv.vendor_email}</span>
                              </p>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                  </React.Fragment>
                )
              })}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  )
}
