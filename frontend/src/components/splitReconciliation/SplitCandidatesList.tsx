import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Layers,
  Loader2,
  RefreshCw,
  UploadCloud,
  ShieldAlert,
} from 'lucide-react'
import type { MultiMatchCandidate } from '../../types'
import { SplitCandidateCard } from './SplitCandidateCard'

interface SplitCandidatesListProps {
  candidates: MultiMatchCandidate[]
  scanning: boolean
  loadingData: boolean
  applyingInvoiceId: number | null
  expandedCandidates: Record<number, boolean>
  auditNotes: Record<number, string>
  onRefreshData: () => void
  onScanMatches: () => void
  onOpenUpload: () => void
  onToggleExpand: (invoiceId: number) => void
  onAuditNoteChange: (invoiceId: number, note: string) => void
  onApplyMatch: (candidate: MultiMatchCandidate) => void
}

export function SplitCandidatesList({
  candidates,
  scanning,
  loadingData,
  applyingInvoiceId,
  expandedCandidates,
  auditNotes,
  onRefreshData,
  onScanMatches,
  onOpenUpload,
  onToggleExpand,
  onAuditNoteChange,
  onApplyMatch,
}: SplitCandidatesListProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-bold text-foreground">
            Discovered Multi-Transaction Combinations
          </h2>
          <Badge variant="outline" className="font-mono text-xs">
            {candidates.length} Candidate{candidates.length !== 1 ? 's' : ''}
          </Badge>
        </div>

        <Button
          variant="ghost"
          size="sm"
          onClick={onRefreshData}
          disabled={loadingData || scanning}
          className="text-xs gap-1 text-muted-foreground hover:text-foreground cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`} />
          Refresh Data
        </Button>
      </div>

      {scanning ? (
        <Card className="p-12 text-center border-dashed border-border flex flex-col items-center justify-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
          <p className="text-sm font-semibold text-foreground">
            Combinatorial AI Agent Scanning Bank Ledger...
          </p>
          <p className="text-xs text-muted-foreground max-w-md">
            Evaluating combinations of 2, 3, 4, and 5 split bank transactions against all unresolved invoice amounts.
          </p>
        </Card>
      ) : candidates.length === 0 ? (
        <Card className="p-12 text-center border-dashed border-border flex flex-col items-center justify-center gap-3 bg-muted/10">
          <div className="h-12 w-12 rounded-full bg-muted/60 flex items-center justify-center text-muted-foreground">
            <Layers className="h-6 w-6" />
          </div>
          <div>
            <p className="text-base font-semibold text-foreground">No Split Payment Matches Found</p>
            <p className="text-xs text-muted-foreground max-w-lg mt-1">
              Either all invoices are already matched 1-to-1, or remaining transactions in the bank ledger do not form an exact matching sum for any exception invoice.
            </p>
          </div>
          <div className="flex items-center gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={onScanMatches}
              className="text-xs gap-1.5 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Scan Again
            </Button>
            <Button
              size="sm"
              onClick={onOpenUpload}
              className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs gap-1.5 cursor-pointer"
            >
              <UploadCloud className="h-3.5 w-3.5" />
              Upload New Transactions
            </Button>
          </div>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Safety Policy Notice: Human Approval Mandatory */}
          <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs flex items-start gap-3 text-amber-950 dark:text-amber-200">
            <ShieldAlert className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Human Authorization Mandatory for Split Payments</p>
              <p className="text-muted-foreground mt-0.5 leading-relaxed">
                Autonomous policy strictly prohibits automatically combining and approving multiple payments. The AI has identified and verified candidate combinations below—please review and click <strong>Approve &amp; Reconcile</strong> to execute.
              </p>
            </div>
          </div>

          {candidates.map((candidate) => (
            <SplitCandidateCard
              key={candidate.invoice_id}
              candidate={candidate}
              isExpanded={expandedCandidates[candidate.invoice_id] ?? true}
              isApplying={applyingInvoiceId === candidate.invoice_id}
              auditNote={auditNotes[candidate.invoice_id] || ''}
              onToggleExpand={onToggleExpand}
              onAuditNoteChange={onAuditNoteChange}
              onApplyMatch={onApplyMatch}
            />
          ))}
        </div>
      )}
    </div>
  )
}
