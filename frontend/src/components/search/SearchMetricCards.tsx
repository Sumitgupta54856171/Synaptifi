import { Card, CardContent } from '@/components/ui/card'
import {
  FileText,
  FileQuestion,
  CheckCircle2,
  X,
  Landmark,
  DollarSign,
  Flame,
} from 'lucide-react'
import type {
  AISearchQueryResponse,
  AISearchTransactionItem,
} from '../../types'

interface SearchMetricCardsProps {
  result: AISearchQueryResponse
  targetTx: AISearchTransactionItem | null
}

export function SearchMetricCards({
  result,
  targetTx,
}: SearchMetricCardsProps) {
  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val)

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* 1. Invoice Existence */}
      <Card className="border-border/60">
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Invoice Status
            </span>
            {result.summary.has_matching_invoice ? (
              <FileText className="h-4 w-4 text-emerald-500" />
            ) : (
              <FileQuestion className="h-4 w-4 text-rose-500" />
            )}
          </div>
          <div className="mt-2">
            <div className="text-xl font-bold text-foreground flex items-center gap-2">
              {result.summary.has_matching_invoice ? (
                <>
                  <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                  {result.summary.total_invoices} Invoice(s) Found
                </>
              ) : (
                <>
                  <X className="h-5 w-5 text-rose-500" />
                  No Invoices Found
                </>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {result.extracted_entities.vendor_name
                ? `Vendor: ${result.extracted_entities.vendor_name}`
                : 'Across all vendors'}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* 2. Bank Ledger Records */}
      <Card className="border-border/60">
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              {targetTx ? 'Ledger Record' : 'Bank Ledger'}
            </span>
            <Landmark className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-2">
            <div className="text-xl font-bold text-foreground flex items-center gap-2">
              {targetTx ? (
                <span className="font-mono text-emerald-600 dark:text-emerald-400">
                  #{targetTx.id} {targetTx.reference_id ? `(${targetTx.reference_id})` : ''}
                </span>
              ) : (
                <span>{result.matched_transactions?.length || 0} Ledger Records</span>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {targetTx
                ? `${result.matched_transactions?.length || 1} Total Ledger Match(es)`
                : `${result.summary.matched_transactions_count || 0} Reconciled, ${
                    result.summary.unmatched_transactions_count || 0
                  } Available`}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* 3. Payment Amount */}
      <Card className="border-border/60">
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Payment Volume
            </span>
            <DollarSign className="h-4 w-4 text-blue-500" />
          </div>
          <div className="mt-2">
            <div className="text-xl font-bold text-blue-600 dark:text-blue-400 font-mono">
              {formatCurrency(
                result.summary.total_amount > 0
                  ? result.summary.total_amount
                  : result.summary.total_transaction_amount || 0
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Paid: {formatCurrency(result.summary.paid_amount)} | Due:{' '}
              {formatCurrency(result.summary.pending_amount)}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* 4. Fire / Discrepancy Invoices */}
      <Card className="border-border/60">
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Fire Invoice Alert
            </span>
            <Flame
              className={`h-4 w-4 ${
                result.summary.has_exceptions_or_flags
                  ? 'text-rose-500 animate-bounce'
                  : 'text-muted-foreground'
              }`}
            />
          </div>
          <div className="mt-2">
            <div className="text-lg font-bold flex items-center gap-2">
              {result.summary.has_exceptions_or_flags ? (
                <span className="text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                  <Flame className="h-5 w-5" />
                  {result.summary.exception_count + result.summary.rejected_count} Fire/Flagged!
                </span>
              ) : (
                <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="h-5 w-5" />
                  0 Fire Invoices
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {result.summary.has_exceptions_or_flags
                ? 'Action needed in Human Review queue'
                : 'No discrepancy or hold detected'}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
