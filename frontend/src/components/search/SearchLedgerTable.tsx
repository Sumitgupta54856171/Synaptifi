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
import { Landmark, ExternalLink } from 'lucide-react'
import type { AISearchTransactionItem } from '../../types'

interface SearchLedgerTableProps {
  transactions?: AISearchTransactionItem[]
  targetTxId?: number | null
}

export function SearchLedgerTable({
  transactions,
  targetTxId,
}: SearchLedgerTableProps) {
  if (!transactions || transactions.length === 0) return null

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val)

  return (
    <Card className="border-border/60 shadow-xs">
      <CardHeader className="py-3 px-5 border-b border-border/40">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Landmark className="h-4 w-4 text-emerald-500" />
            Bank Ledger Transactions ({transactions.length})
          </CardTitle>
          <Link
            to="/ledger"
            className="text-xs text-primary font-medium hover:underline flex items-center gap-1"
          >
            View All in Ledger <ExternalLink className="h-3 w-3" />
          </Link>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/40 text-xs">
              <TableRow>
                <TableHead className="w-28">Txn # / Ref</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Received Amount</TableHead>
                <TableHead>Description / Narrative</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Linked Invoice</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="text-xs">
              {transactions.map((tx: AISearchTransactionItem) => {
                const isQueryTarget = targetTxId === tx.id
                return (
                  <TableRow
                    key={tx.id}
                    className={`hover:bg-muted/30 transition-colors ${
                      isQueryTarget ? 'bg-emerald-500/5 dark:bg-emerald-950/20 font-medium' : ''
                    }`}
                  >
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-mono font-bold text-foreground flex items-center gap-1">
                          #{tx.id}
                          {isQueryTarget && (
                            <Badge className="bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-none text-[9px] px-1 py-0 h-4">
                              Match
                            </Badge>
                          )}
                        </span>
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {tx.reference_id || `TXN-${tx.id}`}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono whitespace-nowrap">
                      {tx.transaction_date}
                    </TableCell>
                    <TableCell className="text-right font-mono font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                      {formatCurrency(tx.received_amount)}
                    </TableCell>
                    <TableCell
                      className="max-w-[260px] truncate text-foreground"
                      title={tx.description}
                    >
                      {tx.description}
                    </TableCell>
                    <TableCell>
                      {tx.is_matched ? (
                        <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 whitespace-nowrap">
                          Reconciled
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="text-amber-600 dark:text-amber-400 border-amber-500/30 whitespace-nowrap"
                        >
                          Available Match
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {tx.matched_invoice_id || tx.matched_invoice_vendor ? (
                        <div className="flex flex-col text-[11px]">
                          <span className="font-mono font-semibold text-foreground">
                            {tx.matched_invoice_id
                              ? `INV-${String(tx.matched_invoice_id).padStart(4, '0')}`
                              : 'Matched'}
                          </span>
                          <span className="text-muted-foreground truncate max-w-[150px]">
                            {tx.matched_invoice_vendor || 'Linked'} &bull;{' '}
                            {tx.matched_invoice_amount ? formatCurrency(tx.matched_invoice_amount) : ''}
                          </span>
                        </div>
                      ) : (
                        <span className="text-muted-foreground text-[11px] italic">
                          Unallocated deposit
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <Link to="/ledger">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 text-xs gap-1 cursor-pointer"
                        >
                          View <ExternalLink className="h-3 w-3" />
                        </Button>
                      </Link>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  )
}
