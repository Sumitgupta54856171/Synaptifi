import { Card, CardContent } from '@/components/ui/card'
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
import {
  Sparkles,
  Loader2,
  Landmark,
  ArrowRight,
  FileText,
  Calendar,
  ChevronDown,
  ChevronUp,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import type { MultiMatchCandidate } from '../../types'

interface SplitCandidateCardProps {
  candidate: MultiMatchCandidate
  isExpanded: boolean
  isApplying: boolean
  auditNote: string
  onToggleExpand: (invoiceId: number) => void
  onAuditNoteChange: (invoiceId: number, note: string) => void
  onApplyMatch: (candidate: MultiMatchCandidate) => void
}

export function SplitCandidateCard({
  candidate,
  isExpanded,
  isApplying,
  auditNote,
  onToggleExpand,
  onAuditNoteChange,
  onApplyMatch,
}: SplitCandidateCardProps) {
  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val)

  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    } catch {
      return dateStr
    }
  }

  const invoiceCode = candidate.invoice_number || `INV-${String(candidate.invoice_id).padStart(4, '0')}`

  return (
    <Card className="overflow-hidden border-border/80 shadow-xs hover:border-indigo-300 dark:hover:border-indigo-800 transition-all">
      {/* Candidate Header Bar */}
      <div className="p-4 bg-muted/30 border-b border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <Badge className="bg-indigo-600 text-white font-mono text-xs px-2.5 py-0.5">
            Multi-Match Found ({candidate.transactions.length} Transactions)
          </Badge>
          <Badge
            variant="outline"
            className="bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30 text-xs font-semibold gap-1"
          >
            <ShieldAlert className="h-3 w-3" /> Requires Human Approval
          </Badge>
          <span className="font-bold text-sm text-foreground">{candidate.vendor_name}</span>
          <span className="text-xs text-muted-foreground">Invoice {invoiceCode}</span>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <span className="text-xs text-muted-foreground block">Required Amount</span>
            <span className="text-sm font-bold text-foreground">
              {formatCurrency(candidate.invoice_amount)}
            </span>
          </div>

          <div className="h-8 w-px bg-border hidden sm:block" />

          <div className="text-right">
            <span className="text-xs text-muted-foreground block">Combined Deposits</span>
            <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
              {formatCurrency(candidate.combined_amount)}
            </span>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => onToggleExpand(candidate.invoice_id)}
            className="h-8 w-8 p-0 cursor-pointer"
          >
            {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      {/* Expandable Breakdown Body */}
      {isExpanded && (
        <CardContent className="p-6 space-y-6">
          {/* AI Reasoning Notice */}
          <div className="p-3 rounded-lg bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200/50 dark:border-indigo-900/50 text-xs flex items-start gap-2.5">
            <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-indigo-900 dark:text-indigo-200">
                  AI Split Match Detection ({Math.round(candidate.confidence_score * 100)}% Confidence)
                </span>
                {candidate.difference === 0 ? (
                  <Badge variant="outline" className="text-[10px] text-emerald-600 border-emerald-300">
                    Exact Sum Match ($0.00 Diff)
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-[10px] text-amber-600 border-amber-300">
                    Wire Fee Deduction: ${candidate.difference.toFixed(2)}
                  </Badge>
                )}
              </div>
              <p className="text-muted-foreground mt-1 leading-relaxed">{candidate.reasoning}</p>
            </div>
          </div>

          {/* Visual 1-to-Many Mapping Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            {/* Left: Invoice Box */}
            <div className="lg:col-span-4 p-4 rounded-xl border border-border bg-card shadow-2xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5 text-indigo-500" />
                  Single Invoice
                </span>
                <Badge variant="outline" className="font-mono text-[10px]">
                  {invoiceCode}
                </Badge>
              </div>
              <div>
                <p className="font-bold text-base text-foreground">{candidate.vendor_name}</p>
                <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                  <Calendar className="h-3 w-3" /> Due: {formatDate(candidate.due_date)}
                </p>
              </div>
              <div className="pt-2 border-t border-border flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Invoice Total</span>
                <span className="text-base font-bold text-foreground">
                  {formatCurrency(candidate.invoice_amount)}
                </span>
              </div>
            </div>

            {/* Center: Connective Arrow */}
            <div className="lg:col-span-1 flex flex-col items-center justify-center py-2 lg:py-0">
              <div className="h-8 w-8 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <ArrowRight className="h-4 w-4 hidden lg:block" />
                <ChevronDown className="h-4 w-4 lg:hidden" />
              </div>
              <span className="text-[10px] font-bold text-muted-foreground mt-1">= SUM OF</span>
            </div>

            {/* Right: Multiple Transactions List */}
            <div className="lg:col-span-7 space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center justify-between px-1">
                <span className="flex items-center gap-1.5">
                  <Landmark className="h-3.5 w-3.5 text-emerald-500" />
                  Combined Bank Deposits ({candidate.transactions.length} records)
                </span>
                <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                  Total: {formatCurrency(candidate.combined_amount)}
                </span>
              </div>

              <div className="rounded-xl border border-border overflow-hidden bg-card">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40 hover:bg-muted/40 text-[11px]">
                      <TableHead className="w-16">ID</TableHead>
                      <TableHead className="w-24">Date</TableHead>
                      <TableHead>Transaction Memo</TableHead>
                      <TableHead className="text-right w-28">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {candidate.transactions.map((tx) => (
                      <TableRow key={tx.id} className="text-xs hover:bg-muted/20">
                        <TableCell className="font-mono text-muted-foreground text-[11px]">
                          #{tx.id}
                        </TableCell>
                        <TableCell className="text-muted-foreground text-[11px]">
                          {formatDate(tx.transaction_date)}
                        </TableCell>
                        <TableCell className="font-medium text-foreground">{tx.description}</TableCell>
                        <TableCell className="text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(tx.received_amount)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          </div>

          {/* Reviewer Note & Reconcile Button */}
          <div className="pt-4 border-t border-border flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex-1 max-w-md">
              <input
                type="text"
                placeholder="Optional CFO resolution note (e.g. Verified split tranche wire)..."
                value={auditNote}
                onChange={(e) => onAuditNoteChange(candidate.invoice_id, e.target.value)}
                className="w-full text-xs px-3 py-1.5 rounded-lg border border-input bg-background focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <Button
                size="sm"
                disabled={isApplying}
                onClick={() => onApplyMatch(candidate)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2 font-semibold text-xs h-9 px-4 shadow-xs cursor-pointer"
              >
                {isApplying ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Reconciling...
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-4 w-4" />
                    Approve &amp; Reconcile {invoiceCode}
                  </>
                )}
              </Button>
            </div>
          </div>
        </CardContent>
      )}
    </Card>
  )
}
