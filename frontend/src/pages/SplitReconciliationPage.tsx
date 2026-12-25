import { useState, useEffect } from 'react'
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Sparkles,
  CheckCircle2,
  AlertCircle,
  UploadCloud,
  RefreshCw,
  GitMerge,
  AlertTriangle,
  SlidersHorizontal,
  Save,
  Zap,
  XCircle,
} from 'lucide-react'
import {
  useSplitUnmatchedLedger,
  useApplySplitMatchMutation,
  useRejectSplitCandidateMutation,
  usePreIdentifiedSplitCandidates,
  useSplitSettings,
  useUpdateSplitSettingsMutation,
  useAutoAcceptQualifiedMutation,
  useApproveVendorPatternMutation,
  SPLIT_RECONCILIATION_QUERY_KEYS,
} from '../hooks/useSplitReconciliation'
import {
  SplitHeader,
  SplitMetricsCards,
  SplitHowItWorksCard,
} from '../components/splitReconciliation'
import { BankStatementUpload } from '../components/BankStatementUpload'
import type { BannerNotification, PreIdentifiedSplitCandidate } from '../types'
import { useQueryClient } from '@tanstack/react-query'

export function SplitReconciliationPage() {
  // Pre-identified candidates loaded immediately (fast — no combinatorial scan)
  const {
    data: preIdentified = [],
    isLoading: loadingPreIdentified,
    refetch: refetchPreIdentified,
  } = usePreIdentifiedSplitCandidates()

  // Unmatched ledger for metrics display
  const { data: unmatchedLedgers = [], isLoading: loadingLedgers, refetch: refetchLedgers } = useSplitUnmatchedLedger()

  // Split limit settings and auto-accept mutations
  const { data: splitSettings, isLoading: loadingSettings } = useSplitSettings()
  const updateSettingsMutation = useUpdateSplitSettingsMutation()
  const autoAcceptMutation = useAutoAcceptQualifiedMutation()

  const applyMutation = useApplySplitMatchMutation()
  const rejectMutation = useRejectSplitCandidateMutation()
  const approvePatternMutation = useApproveVendorPatternMutation()
  const queryClient = useQueryClient()

  const [showUploadModal, setShowUploadModal] = useState(false)
  const [notification, setNotification] = useState<BannerNotification | null>(null)
  const [auditNotes, setAuditNotes] = useState<Record<string, string>>({})
  const [expandedPreId, setExpandedPreId] = useState<Record<string, boolean>>({})

  // Limit mode: 'pct' | 'amount'
  const [limitMode, setLimitMode] = useState<'pct' | 'amount'>('pct')
  const [limitValue, setLimitValue] = useState<string>('')

  // Sync settings when loaded
  useEffect(() => {
    if (splitSettings) {
      if (splitSettings.split_auto_accept_amount != null && splitSettings.split_auto_accept_amount > 0) {
        setLimitMode('amount')
        setLimitValue(String(splitSettings.split_auto_accept_amount))
      } else if (splitSettings.split_auto_accept_pct != null && splitSettings.split_auto_accept_pct > 0) {
        setLimitMode('pct')
        setLimitValue(String(splitSettings.split_auto_accept_pct))
      } else {
        setLimitMode('pct')
        setLimitValue('5.0')
      }
    }
  }, [splitSettings])

  const handleSaveLimit = () => {
    const val = parseFloat(limitValue)
    if (isNaN(val) || val <= 0) {
      updateSettingsMutation.mutate({
        split_auto_accept_pct: null,
        split_auto_accept_amount: null,
      })
      return
    }
    if (limitMode === 'pct') {
      updateSettingsMutation.mutate({
        split_auto_accept_pct: val,
        split_auto_accept_amount: null,
      })
    } else {
      updateSettingsMutation.mutate({
        split_auto_accept_amount: val,
        split_auto_accept_pct: null,
      })
    }
  }

  const handleRunAutoAccept = () => {
    autoAcceptMutation.mutate(undefined, {
      onSuccess: (res) => {
        setNotification({
          type: res.auto_accepted_count > 0 ? 'success' : 'info',
          message: res.message,
          subMessage: res.auto_accepted_count > 0 ? `${res.auto_accepted_count} invoice(s) automatically reconciled.` : undefined,
        })
        refreshAllData()
      },
    })
  }

  const loadingData = loadingPreIdentified || loadingLedgers
  const applyingInvoiceId = applyMutation.isPending && applyMutation.variables ? applyMutation.variables.invoiceId : null
  const rejectingInvoiceId = rejectMutation.isPending && rejectMutation.variables ? rejectMutation.variables.invoiceId : null

  // Apply a pre-identified split candidate
  const handleApplyPreIdentified = (candidate: PreIdentifiedSplitCandidate) => {
    const candidateKey = candidate.candidate_id || `${candidate.invoice_id}-${candidate.combination_index || 1}`
    const ledgerIds = candidate.transactions.map((t) => t.id)
    const userNote = auditNotes[candidateKey]?.trim() || auditNotes[String(candidate.invoice_id)]?.trim() || 'Approved by CFO in Split Reconciliation Review.'
    applyMutation.mutate(
      { invoiceId: candidate.invoice_id, ledgerIds, userNote },
      {
        onSuccess: (res) => {
          setNotification({
            type: 'success',
            message: `Reconciled Invoice ${candidate.invoice_number || candidate.invoice_id} (${candidate.vendor_name})!`,
            subMessage: `Split match applied — $${res.reconciled_amount.toFixed(2)} reconciled.`,
          })
          refetchPreIdentified()
          refetchLedgers()
        },
        onError: (err) => {
          setNotification({ type: 'destructive', message: err.message || 'Failed to apply split match.' })
        },
      }
    )
  }

  // Reject a pre-identified split candidate (leaves invoice in general exceptions review)
  const handleRejectPreIdentified = (candidate: PreIdentifiedSplitCandidate) => {
    const candidateKey = candidate.candidate_id || `${candidate.invoice_id}-${candidate.combination_index || 1}`
    const userNote = auditNotes[candidateKey]?.trim() || auditNotes[String(candidate.invoice_id)]?.trim() || 'Rejected split match combination in CFO Review.'
    rejectMutation.mutate(
      { invoiceId: candidate.invoice_id, reason: userNote },
      {
        onSuccess: (res) => {
          setNotification({
            type: 'info',
            message: `Rejected Split Match for Invoice ${candidate.invoice_number || candidate.invoice_id}`,
            subMessage: res.message || 'Candidate removed from Split page and retained in Exceptions queue for manual review.',
          })
          refetchPreIdentified()
          refetchLedgers()
        },
        onError: (err) => {
          setNotification({ type: 'destructive', message: err.message || 'Failed to reject split candidate.' })
        },
      }
    )
  }

  const handleApprovePattern = (vendorName: string, bankPartyName: string, sourceInvoiceId: number) => {
    approvePatternMutation.mutate(
      {
        vendor_name: vendorName,
        bank_party_name: bankPartyName,
        source_invoice_id: sourceInvoiceId,
        notes: `Approved vendor pattern '${bankPartyName}' -> '${vendorName}' via Split Reconciliation page.`,
      },
      {
        onSuccess: (res) => {
          setNotification({
            type: 'success',
            message: `Approved Pattern: ${res.bank_party_name} ↔ ${res.vendor_name}`,
            subMessage: 'Saved to VendorAssociationHistory. All reconciliation phases will now recognize this association.',
          })
          refetchPreIdentified()
        },
      }
    )
  }

  const toggleExpandPreId = (candidateKey: string) => {
    setExpandedPreId((prev) => ({ ...prev, [candidateKey]: !prev[candidateKey] }))
  }

  const handleAuditNoteChange = (candidateKey: string, note: string) => {
    setAuditNotes((prev) => ({ ...prev, [candidateKey]: note }))
  }

  const refreshAllData = () => {
    refetchPreIdentified()
    refetchLedgers()
    queryClient.invalidateQueries({ queryKey: SPLIT_RECONCILIATION_QUERY_KEYS.all })
  }

  return (
    <div className="space-y-8 animate-fade-in pb-12">
      {/* Top Banner Notification */}
      {notification && (
        <div
          className={`p-4 rounded-xl border flex items-start justify-between shadow-xs transition-all ${
            notification.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-900 dark:text-emerald-200'
              : notification.type === 'destructive'
              ? 'bg-rose-500/10 border-rose-500/20 text-rose-900 dark:text-rose-200'
              : 'bg-blue-500/10 border-blue-500/20 text-blue-900 dark:text-blue-200'
          }`}
        >
          <div className="flex items-start gap-3">
            {notification.type === 'success' ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            ) : notification.type === 'destructive' ? (
              <AlertCircle className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            ) : (
              <Sparkles className="h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
            )}
            <div>
              <p className="font-semibold text-sm">{notification.message}</p>
              {notification.subMessage && (
                <p className="text-xs opacity-90 mt-0.5">{notification.subMessage}</p>
              )}
            </div>
          </div>
          <button onClick={() => setNotification(null)} className="text-xs opacity-60 hover:opacity-100 cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Page Header */}
      <SplitHeader
        showUploadModal={showUploadModal}
        onToggleUploadModal={() => setShowUploadModal(!showUploadModal)}
      />

      {/* Summary Metric Cards */}
      <SplitMetricsCards
        exceptionsCount={preIdentified.length}
        unmatchedLedgersCount={unmatchedLedgers.length}
        candidatesCount={preIdentified.length}
      />

      {/* Split Limit & Auto-Accept Configuration Card */}
      <Card className="border-indigo-100 dark:border-indigo-900/40 bg-gradient-to-r from-indigo-50/40 via-background to-blue-50/30 dark:from-indigo-950/20 dark:via-background dark:to-blue-950/20 shadow-xs">
        <CardContent className="p-4 sm:p-5">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                <h3 className="font-semibold text-sm text-foreground">
                  Split Shortfall Limit &amp; Auto-Accept Policy
                </h3>
                {splitSettings?.split_auto_accept_pct ? (
                  <Badge variant="outline" className="text-xs bg-indigo-500/10 border-indigo-200 text-indigo-700 dark:text-indigo-300">
                    Active Limit: {splitSettings.split_auto_accept_pct}%
                  </Badge>
                ) : splitSettings?.split_auto_accept_amount ? (
                  <Badge variant="outline" className="text-xs bg-indigo-500/10 border-indigo-200 text-indigo-700 dark:text-indigo-300">
                    Active Limit: ${splitSettings.split_auto_accept_amount.toFixed(2)}
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-xs bg-muted text-muted-foreground">
                    Manual Approval Required
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                Set maximum allowable shortfall/exceed tolerance. Split candidates satisfying this threshold can be auto-accepted without manual clicking.
              </p>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
              {/* Mode switch */}
              <div className="flex items-center rounded-lg border bg-muted/30 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setLimitMode('pct')}
                  className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                    limitMode === 'pct'
                      ? 'bg-background text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Percentage (%)
                </button>
                <button
                  type="button"
                  onClick={() => setLimitMode('amount')}
                  className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                    limitMode === 'amount'
                      ? 'bg-background text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Amount ($)
                </button>
              </div>

              {/* Input field */}
              <div className="relative w-28">
                <input
                  type="number"
                  step={limitMode === 'pct' ? '0.1' : '5'}
                  min="0"
                  max={limitMode === 'pct' ? '100' : '10000'}
                  value={limitValue}
                  onChange={(e) => setLimitValue(e.target.value)}
                  placeholder={limitMode === 'pct' ? 'e.g. 5.0' : 'e.g. 50'}
                  className="w-full text-xs font-mono font-medium rounded-lg border px-2.5 py-1.5 bg-background outline-none focus:ring-1 focus:ring-indigo-500"
                />
                <span className="absolute right-2.5 top-1.5 text-xs text-muted-foreground pointer-events-none">
                  {limitMode === 'pct' ? '%' : '$'}
                </span>
              </div>

              {/* Save Limit Button */}
              <Button
                size="sm"
                variant="outline"
                onClick={handleSaveLimit}
                disabled={updateSettingsMutation.isPending || loadingSettings}
                className="text-xs h-8 px-3 border-indigo-200 dark:border-indigo-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 gap-1.5"
              >
                <Save className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                {updateSettingsMutation.isPending ? 'Saving...' : 'Save Limit'}
              </Button>

              {/* Auto-Accept Qualified Button */}
              <Button
                size="sm"
                onClick={handleRunAutoAccept}
                disabled={
                  autoAcceptMutation.isPending ||
                  (!splitSettings?.split_auto_accept_pct && !splitSettings?.split_auto_accept_amount) ||
                  preIdentified.length === 0
                }
                className="text-xs h-8 px-3 bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5 shadow-xs"
              >
                <Zap className={`h-3.5 w-3.5 ${autoAcceptMutation.isPending ? 'animate-bounce' : ''}`} />
                {autoAcceptMutation.isPending ? 'Auto-Accepting...' : 'Auto-Accept Qualified'}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Upload Drawer */}
      {showUploadModal && (
        <Card className="border-indigo-200 dark:border-indigo-900/50 bg-indigo-50/20 dark:bg-indigo-950/10">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <UploadCloud className="h-5 w-5 text-indigo-600" />
              Upload Bank Statement / Split Ledger Deposits
            </CardTitle>
            <CardDescription className="text-xs">
              Upload bank statements (PDF, CSV, TSV) to automatically extract and populate new bank transactions for reconciliation.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <BankStatementUpload
              onUploadSuccess={() => {
                refreshAllData()
              }}
            />
          </CardContent>
        </Card>
      )}

      {/* ── PRE-IDENTIFIED SPLIT CANDIDATES (AI flagged) ── */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              <CardTitle className="text-base">AI-Flagged Split Candidates</CardTitle>
              {preIdentified.length > 0 && (
                <Badge variant="destructive" className="text-xs">{preIdentified.length} Pending Review</Badge>
              )}
            </div>
            <Button variant="ghost" size="sm" onClick={refreshAllData} disabled={loadingData}>
              <RefreshCw className={`h-4 w-4 mr-1 ${loadingData ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
          <CardDescription className="text-xs">
            These invoices were flagged by the AI agent as multi-deposit split payments requiring human approval.
            No ledger transactions have been consumed yet.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loadingPreIdentified ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
              <RefreshCw className="h-4 w-4 animate-spin" /> Loading split candidates...
            </div>
          ) : preIdentified.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">
              No AI-flagged split candidates at this time.
            </p>
          ) : (
            <div className="space-y-4">
              {preIdentified.map((candidate) => {
                const candidateKey = candidate.candidate_id || `${candidate.invoice_id}-${candidate.combination_index || 1}`
                const isExpanded = expandedPreId[candidateKey] ?? true

                return (
                <div
                  key={candidateKey}
                  className="border rounded-xl p-4 bg-amber-50/30 dark:bg-amber-950/10 border-amber-200 dark:border-amber-900/40"
                >
                  {/* Header row */}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <GitMerge className="h-4 w-4 text-amber-600 shrink-0" />
                        <span className="font-semibold text-sm">
                          {candidate.invoice_number || `INV-${candidate.invoice_id}`}
                        </span>
                        <span className="text-muted-foreground text-xs">— {candidate.vendor_name}</span>
                        {candidate.total_combinations && candidate.total_combinations > 1 && (
                          <Badge variant="outline" className="text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-300">
                            Combination {candidate.combination_index} of {candidate.total_combinations}
                          </Badge>
                        )}
                        <Badge variant="outline" className="text-xs border-amber-400 text-amber-700 dark:text-amber-300">
                          {candidate.coverage_pct}% covered
                        </Badge>
                        <Badge variant="outline" className="text-xs">
                          {candidate.transactions.length} ledger entries
                        </Badge>
                      </div>
                      <div className="mt-1 text-xs text-muted-foreground flex items-center gap-1.5 flex-wrap">
                        <span>Invoice: <strong>${candidate.invoice_amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong></span>
                        <span>·</span>
                        <span>Ledger total: <strong>${candidate.total_ledger_amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong></span>
                        <span>·</span>
                        {candidate.shortfall < 0 ? (
                          <span>Exceed Amount: <strong className="text-emerald-600 dark:text-emerald-400 font-semibold">+${Math.abs(candidate.shortfall).toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong> (Overpaid)</span>
                        ) : candidate.shortfall > 0 ? (
                          <span>Shortfall: <strong className="text-rose-600 dark:text-rose-400 font-semibold">${candidate.shortfall.toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong></span>
                        ) : (
                          <span className="text-emerald-600 font-semibold">Exact Match ($0.00 difference)</span>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => toggleExpandPreId(candidateKey)}
                      className="text-xs text-blue-600 hover:underline shrink-0"
                    >
                      {isExpanded ? 'Collapse' : 'Expand'}
                    </button>
                  </div>

                  {/* Expanded detail */}
                  {isExpanded && (
                    <div className="mt-3 space-y-3">
                      {/* Transactions list */}
                      <div className="space-y-1.5">
                        {candidate.transactions.map((txn) => (
                          <div
                            key={txn.id}
                            className="flex flex-col sm:flex-row sm:items-center justify-between text-xs bg-white dark:bg-zinc-900 rounded-lg px-3 py-2 border gap-2"
                          >
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-muted-foreground font-mono">Ledger #{txn.id}</span>
                              <span className="font-mono font-medium">${txn.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                              <span className="text-muted-foreground">{txn.transaction_date}</span>
                              <Badge variant={txn.is_matched ? 'default' : 'secondary'} className="text-[10px] h-5">
                                {txn.is_matched ? 'Matched' : 'Unmatched'}
                              </Badge>
                            </div>

                            <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap justify-between sm:justify-end">
                              <span className="truncate max-w-[200px] text-muted-foreground" title={txn.description}>{txn.description}</span>
                              {txn.party_name && (
                                <Badge variant="outline" className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono shrink-0">
                                  Pattern: {txn.party_name}
                                </Badge>
                              )}
                              {txn.party_name && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={approvePatternMutation.isPending}
                                  onClick={() => handleApprovePattern(candidate.vendor_name, txn.party_name!, candidate.invoice_id)}
                                  className="h-6 text-[11px] px-2 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 shrink-0 gap-1"
                                  title={`Save verified pattern '${txn.party_name}' -> '${candidate.vendor_name}' into VendorAssociationHistory`}
                                >
                                  <Sparkles className="h-3 w-3 text-indigo-500" />
                                  Approve Pattern
                                </Button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* AI Reasoning */}
                      <div className="text-xs text-muted-foreground bg-zinc-50 dark:bg-zinc-900 rounded-lg px-3 py-2 border">
                        <span className="font-medium">AI Note: </span>{candidate.reasoning}
                      </div>

                      {/* Audit note input + action buttons */}
                      <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                        <input
                          type="text"
                          value={auditNotes[candidateKey] || ''}
                          onChange={(e) => handleAuditNoteChange(candidateKey, e.target.value)}
                          placeholder="Optional CFO note (e.g. Approved wire tranche or Reject mismatch)..."
                          className="flex-1 text-xs border rounded-lg px-3 py-1.5 bg-background outline-none focus:ring-1 focus:ring-blue-500"
                        />
                        <div className="flex items-center gap-2 shrink-0">
                          {/* Reject Button */}
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-xs border-rose-300 dark:border-rose-900 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 gap-1.5"
                            disabled={
                              rejectingInvoiceId === candidate.invoice_id ||
                              applyingInvoiceId === candidate.invoice_id
                            }
                            onClick={() => handleRejectPreIdentified(candidate)}
                          >
                            {rejectingInvoiceId === candidate.invoice_id ? (
                              <><RefreshCw className="h-3.5 w-3.5 animate-spin" /> Rejecting...</>
                            ) : (
                              <><XCircle className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" /> Reject Match</>
                            )}
                          </Button>

                          {/* Approve Button */}
                          <Button
                            size="sm"
                            className="text-xs bg-amber-600 hover:bg-amber-700 text-white gap-1.5"
                            disabled={
                              applyingInvoiceId === candidate.invoice_id ||
                              rejectingInvoiceId === candidate.invoice_id ||
                              candidate.transactions.length === 0 ||
                              candidate.transactions.some((t) => t.is_matched)
                            }
                            onClick={() => handleApplyPreIdentified(candidate)}
                          >
                            {applyingInvoiceId === candidate.invoice_id ? (
                              <><RefreshCw className="h-3.5 w-3.5 animate-spin" /> Applying...</>
                            ) : (
                              <><CheckCircle2 className="h-3.5 w-3.5" /> Approve &amp; Reconcile</>
                            )}
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>


      {/* How it Works Footer */}
      <SplitHowItWorksCard />
    </div>
  )
}
