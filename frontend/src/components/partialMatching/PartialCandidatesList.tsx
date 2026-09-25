import {
  Card,
  CardContent,
} from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  ShieldCheck,
  Info,
  FileText,
  Landmark,
  Percent,
  XCircle,
  Check,
  Loader2,
} from 'lucide-react'
import type { PartialMatchCandidate } from '../../types'

function formatCurrency(val: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val)
}

function formatDate(dateStr: string) {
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

interface PartialCandidatesListProps {
  candidates: PartialMatchCandidate[]
  loading: boolean
  processingCandidateId: string | null
  customNotes: Record<string, string>
  sendEmailMap: Record<string, boolean>
  onNotesChange: (candidateId: string, notes: string) => void
  onEmailMapChange: (candidateId: string, sendEmail: boolean) => void
  onAcceptMatch: (candidate: PartialMatchCandidate) => void
  onRequestReject: (candidate: PartialMatchCandidate) => void
}

export function PartialCandidatesList({
  candidates,
  loading,
  processingCandidateId,
  customNotes,
  sendEmailMap,
  onNotesChange,
  onEmailMapChange,
  onAcceptMatch,
  onRequestReject,
}: PartialCandidatesListProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-bold tracking-tight text-foreground">
            Partial Match Candidates Awaiting Approval
          </h2>
          <Badge variant="secondary" className="text-xs font-semibold">
            {candidates.length}
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground hidden sm:block">
          Accepting credits the deposit, tracks the remaining balance, and creates an automated Reminder &amp; Alert.
        </p>
      </div>

      {loading ? (
        <Card className="p-12 text-center border-dashed">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-teal-600 mb-3" />
          <p className="text-sm font-medium text-muted-foreground">
            Scanning active exception invoices and bank deposits for partial matches...
          </p>
        </Card>
      ) : candidates.length === 0 ? (
        <Card className="p-10 text-center border-dashed bg-card/60">
          <ShieldCheck className="h-10 w-10 text-emerald-500/80 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-foreground">No Pending Partial Candidates</h3>
          <p className="text-xs text-muted-foreground max-w-md mx-auto mt-1">
            All partial payments detected during AI reconciliation have been reviewed, or there are no unallocated deposits matching active invoices.
          </p>
        </Card>
      ) : (
        <div className="space-y-4">
          {candidates.map((candidate) => {
            const isProcessing = processingCandidateId === candidate.candidate_id
            const proposedPercent = Math.min(100, Math.round(candidate.total_coverage_pct))

            return (
              <Card
                key={candidate.candidate_id}
                className="border-border/90 hover:border-teal-500/40 transition-all shadow-xs overflow-hidden"
              >
                <div className="bg-muted/40 px-5 py-3 border-b border-border/70 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Badge className="bg-teal-600 text-white font-mono text-xs">
                      Invoice #{candidate.invoice_number}
                    </Badge>
                    <span className="font-semibold text-sm text-foreground">
                      {candidate.vendor_name}
                    </span>
                    <Badge variant="outline" className="text-[11px] font-normal border-border">
                      Due {formatDate(candidate.due_date)}
                    </Badge>
                    {candidate.is_completion && (
                      <Badge className="bg-emerald-600 text-white text-[11px] font-semibold">
                        Completes Remaining Balance
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                      {candidate.confidence}% Match Confidence
                    </span>
                  </div>
                </div>

                <CardContent className="p-5 space-y-4">
                  {/* Discrepancy Diagnostics Note */}
                  <div className="p-3 rounded-lg bg-teal-500/5 border border-teal-500/20 text-xs flex items-start gap-2.5">
                    <Info className="h-4 w-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold text-teal-900 dark:text-teal-200">
                        AI Discrepancy Diagnostics:
                      </span>{' '}
                      <span className="text-muted-foreground">{candidate.match_reason}</span>
                    </div>
                  </div>

                  {/* 3-Column Comparison Grid */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
                    {/* Left: Invoice Position */}
                    <div className="p-3.5 rounded-lg bg-background border border-border/70 space-y-2">
                      <p className="font-semibold text-muted-foreground flex items-center gap-1.5">
                        <FileText className="h-3.5 w-3.5 text-teal-600" />
                        Current Status (Before This Payment)
                      </p>
                      <div className="space-y-1 pt-1">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Total Invoiced:</span>
                          <span className="font-bold text-foreground">
                            {formatCurrency(candidate.total_invoice_amount)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Already Paid / Credited:</span>
                          <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                            {formatCurrency(candidate.already_paid)}
                          </span>
                        </div>
                        <div className="flex justify-between border-t border-border/60 pt-1">
                          <span className="text-muted-foreground">Current Unpaid Balance:</span>
                          <span className="font-bold text-amber-600 dark:text-amber-400">
                            {formatCurrency(candidate.current_remaining_balance)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Center: Proposed Deposit */}
                    <div className="p-3.5 rounded-lg bg-background border border-border/70 space-y-2">
                      <p className="font-semibold text-muted-foreground flex items-center gap-1.5">
                        <Landmark className="h-3.5 w-3.5 text-indigo-600" />
                        Incoming Deposit #{candidate.ledger_id}
                      </p>
                      <div className="space-y-1 pt-1">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Deposit Reference:</span>
                          <span className="font-mono font-medium text-foreground">
                            {candidate.ledger_reference}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Transaction Date:</span>
                          <span>{formatDate(candidate.ledger_date)}</span>
                        </div>
                        <div className="flex justify-between border-t border-border/60 pt-1">
                          <span className="text-muted-foreground">Deposit Amount:</span>
                          <span className="font-bold text-teal-600 dark:text-teal-400">
                            +{formatCurrency(candidate.ledger_amount)}
                          </span>
                        </div>
                        <div className="pt-1">
                          <span className="text-[11px] text-muted-foreground line-clamp-1 italic">
                            "{candidate.ledger_description}"
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Right: Outcome Breakdown & Coverage */}
                    <div className="p-3.5 rounded-lg bg-background border border-border/70 space-y-2">
                      <p className="font-semibold text-muted-foreground flex items-center gap-1.5">
                        <Percent className="h-3.5 w-3.5 text-emerald-600" />
                        After You Accept This Deposit
                      </p>
                      <div className="space-y-1 pt-1">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">New Total Paid:</span>
                          <span className="font-bold text-emerald-600 dark:text-emerald-400">
                            {formatCurrency(candidate.proposed_total_paid)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">New Remaining Balance:</span>
                          <span className="font-bold text-amber-600 dark:text-amber-400">
                            {formatCurrency(candidate.proposed_remaining_balance)}
                          </span>
                        </div>
                        <div className="pt-2">
                          <div className="flex justify-between text-[11px] mb-1 font-medium">
                            <span>Coverage Progress</span>
                            <span className="font-bold text-teal-600 dark:text-teal-400">
                              {proposedPercent}%
                            </span>
                          </div>
                          <div className="w-full bg-slate-200 dark:bg-zinc-800 rounded-full h-2 overflow-hidden">
                            <div
                              className={`h-2 rounded-full transition-all duration-500 ${
                                candidate.is_completion ? 'bg-emerald-500' : 'bg-teal-500'
                              }`}
                              style={{ width: `${Math.min(100, Math.max(5, proposedPercent))}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Review Controls & Actions */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-border/70">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
                      <Input
                        placeholder="Optional audit notes (e.g. Approved 1st tranche per vendor terms)..."
                        value={customNotes[candidate.candidate_id] || ''}
                        onChange={(e) => onNotesChange(candidate.candidate_id, e.target.value)}
                        className="text-xs h-8 sm:max-w-md bg-background"
                      />
                      <label className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={sendEmailMap[candidate.candidate_id] ?? true}
                          onChange={(e) => onEmailMapChange(candidate.candidate_id, e.target.checked)}
                          className="rounded border-border text-teal-600 focus:ring-teal-500 h-3.5 w-3.5"
                        />
                        Dispatch Remainder Reminder Notice
                      </label>
                    </div>

                    <div className="flex items-center gap-2 justify-end">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onRequestReject(candidate)}
                        disabled={isProcessing}
                        className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs h-8 gap-1 border-border"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </Button>

                      <Button
                        size="sm"
                        onClick={() => onAcceptMatch(candidate)}
                        disabled={isProcessing}
                        className="bg-teal-600 hover:bg-teal-700 text-white text-xs h-8 gap-1.5 font-semibold shadow-xs"
                      >
                        {isProcessing ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            Applying...
                          </>
                        ) : (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            Accept Partial Match
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
