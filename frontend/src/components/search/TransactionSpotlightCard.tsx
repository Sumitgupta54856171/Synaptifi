import { Link } from 'react-router-dom'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Landmark, FileText, Calendar } from 'lucide-react'
import type { AISearchTransactionItem } from '../../types'

interface TransactionSpotlightCardProps {
  targetTx: AISearchTransactionItem | null
  searchedTxId?: number | null
}

export function TransactionSpotlightCard({
  targetTx,
  searchedTxId,
}: TransactionSpotlightCardProps) {
  if (!targetTx) return null

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val)

  return (
    <Card className="border-emerald-500/40 bg-gradient-to-br from-emerald-500/10 via-card to-background shadow-md overflow-hidden animate-in fade-in duration-300">
      <CardHeader className="py-3 px-5 bg-emerald-500/15 border-b border-emerald-500/25">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold shadow-2xs">
              <Landmark className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base font-bold flex items-center gap-2 text-foreground">
                Bank Ledger Transaction #{targetTx.id} Spotlight
                <Badge
                  variant="outline"
                  className="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800 text-[11px] font-semibold"
                >
                  {targetTx.is_matched ? 'Reconciled & Matched' : 'Available Deposit'}
                </Badge>
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                {searchedTxId
                  ? `Identified for transaction query #${searchedTxId}`
                  : 'Top matching bank ledger record'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link to="/ledger">
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-xs gap-1.5 border-border/80 hover:bg-muted cursor-pointer"
              >
                <Landmark className="h-3.5 w-3.5 text-emerald-500" />
                View in Ledger
              </Button>
            </Link>
            {targetTx.matched_invoice_id && (
              <Link to="/invoices">
                <Button
                  variant="secondary"
                  size="sm"
                  className="h-8 text-xs gap-1.5 hover:bg-muted cursor-pointer"
                >
                  <FileText className="h-3.5 w-3.5 text-blue-500" />
                  View Invoices
                </Button>
              </Link>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Left Column: Bank Transaction Details */}
          <div className="p-4 rounded-xl bg-background border border-border/70 space-y-3 shadow-2xs">
            <div className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Landmark className="h-3.5 w-3.5 text-emerald-500" />
                Bank Ledger Deposit
              </span>
              <span className="font-mono text-foreground font-semibold">TXN #{targetTx.id}</span>
            </div>

            <div className="flex items-baseline justify-between pt-1">
              <span className="text-xs text-muted-foreground">Settled Amount</span>
              <span className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400">
                {formatCurrency(targetTx.received_amount)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 text-xs border-t border-border/50">
              <div>
                <span className="text-muted-foreground block text-[11px]">Reference / Code</span>
                <span className="font-mono font-semibold text-foreground text-xs">
                  {targetTx.reference_id || `TXN-${targetTx.id}`}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground block text-[11px]">Transaction Date</span>
                <span className="font-mono font-semibold text-foreground text-xs flex items-center gap-1">
                  <Calendar className="h-3 w-3 text-muted-foreground" />
                  {targetTx.transaction_date || '—'}
                </span>
              </div>
            </div>

            <div className="pt-2 border-t border-border/50 text-xs">
              <span className="text-muted-foreground block text-[11px]">Bank Description / Narrative</span>
              <p className="font-medium text-foreground mt-0.5 leading-snug">{targetTx.description}</p>
            </div>
          </div>

          {/* Right Column: Linked Invoice Details */}
          <div className="p-4 rounded-xl bg-background border border-border/70 space-y-3 shadow-2xs">
            <div className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5 text-blue-500" />
                Linked Invoice Information
              </span>
              {targetTx.is_matched ? (
                <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 text-[10px]">
                  Reconciled
                </Badge>
              ) : (
                <Badge
                  variant="outline"
                  className="text-amber-600 dark:text-amber-400 border-amber-500/30 text-[10px]"
                >
                  Available
                </Badge>
              )}
            </div>

            {targetTx.matched_invoice_id || targetTx.matched_invoice_vendor ? (
              <>
                <div className="flex items-baseline justify-between pt-1">
                  <span className="text-xs text-muted-foreground">Invoice Reference</span>
                  <span className="text-base font-bold font-mono text-foreground">
                    {targetTx.matched_invoice_id
                      ? `INV-${String(targetTx.matched_invoice_id).padStart(4, '0')}`
                      : 'Matched'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 text-xs border-t border-border/50">
                  <div>
                    <span className="text-muted-foreground block text-[11px]">Vendor Name</span>
                    <span className="font-semibold text-foreground text-xs">
                      {targetTx.matched_invoice_vendor || 'Linked Vendor'}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-[11px]">Invoice Amount</span>
                    <span className="font-mono font-semibold text-foreground text-xs">
                      {formatCurrency(targetTx.matched_invoice_amount ?? targetTx.received_amount)}
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-border/50 flex items-center justify-between text-xs">
                  <span className="text-muted-foreground text-[11px]">Invoice Status</span>
                  <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 text-[11px] font-semibold">
                    {(targetTx.matched_invoice_status || 'Paid').toUpperCase()}
                  </Badge>
                </div>
              </>
            ) : (
              <div className="space-y-3 pt-1">
                <p className="text-xs text-muted-foreground leading-relaxed">
                  This bank ledger transaction is currently open as an available match and can be reconciled in the review queue.
                </p>
                <div className="pt-2">
                  <Link to="/reconciliation">
                    <Button
                      size="sm"
                      className="h-8 text-xs bg-purple-600 hover:bg-purple-700 text-white w-full cursor-pointer"
                    >
                      Match in AI Reconciliation Queue
                    </Button>
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
