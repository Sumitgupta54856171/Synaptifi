import { MatchingRules } from './MatchingRules'
import type { MatchingSettings } from '@/types'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  Bot,
  Scale,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Wrench,
} from 'lucide-react'
import type { ReconciliationAuditReport } from '../../types'

interface ReconciliationControlsProps {
  settings: MatchingSettings
  onSettingsChange: (settings: MatchingSettings) => void
  showConfigPanel: boolean
  specialInstructions: string
  feeCutMode: 'auto' | 'custom' | '1.0' | '1.5' | '2.0' | '2.5' | '3.0'
  customFeePct: string
  maxFeeLimit: string
  auditReport: ReconciliationAuditReport | null
  resolvingDuplicates: boolean
  onTogglePanel: () => void
  onSpecialInstructionsChange: (val: string) => void
  onFeeCutModeChange: (val: 'auto' | 'custom' | '1.0' | '1.5' | '2.0' | '2.5' | '3.0') => void
  onCustomFeePctChange: (val: string) => void
  onMaxFeeLimitChange: (val: string) => void
  onResolveDuplicates: () => void
}

export function ReconciliationControls({
  settings,
  onSettingsChange,
  showConfigPanel,
  specialInstructions,
  feeCutMode,
  customFeePct,
  maxFeeLimit,
  auditReport,
  resolvingDuplicates,
  onTogglePanel,
  onSpecialInstructionsChange,
  onFeeCutModeChange,
  onCustomFeePctChange,
  onMaxFeeLimitChange,
  onResolveDuplicates,
}: ReconciliationControlsProps) {
  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val)

  return (
    <Card className="shadow-xs border-border/80 bg-card text-card-foreground p-4 sm:p-5 rounded-2xl space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/60 pb-3">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          <h2 className="text-sm sm:text-base font-semibold text-foreground">
            Reconciliation settings
          </h2>
          <Badge
            variant="outline"
            className="text-[10px] bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800"
          >
            Protocol Config
          </Badge>
        </div>
        <Button
          variant="ghost"
          size="xs"
          onClick={onTogglePanel}
          className="text-xs text-muted-foreground hover:text-foreground self-start sm:self-auto gap-1 cursor-pointer"
        >
          {showConfigPanel ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              <span>Hide Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              <span>Show Controls</span>
            </>
          )}
        </Button>
      </div>

      {showConfigPanel && (
        <div className="space-y-4 pt-1">
          <MatchingRules settings={settings} onChange={onSettingsChange} />
          {/* Row 1: Special Instructions */}
          <div className="space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <Bot className="h-3.5 w-3.5 text-indigo-500" />
                Special Instructions for AI Agent
              </label>
              <span className="text-[11px] text-muted-foreground">
                Vendor fee overrides in percentages or dollars
              </span>
            </div>
            <Textarea
              value={specialInstructions}
              onChange={(e) => onSpecialInstructionsChange(e.target.value)}
              placeholder="e.g. Allow up to 2.5% fee on Stripe or accept $150 fee on HubSpot wire transfers."
              className="min-h-[64px] text-xs leading-relaxed"
            />
            {/* Preset Chips */}
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wider mr-1">
                Presets:
              </span>
              {[
                { label: 'Stripe 2.9%', text: 'Allow up to 2.9% fee on Stripe transactions' },
                { label: 'HubSpot $150 Wire', text: 'Accept $150 bank fee on HubSpot wire transfers' },
                { label: 'Strict 0% Fee', text: 'Strict 0% fee tolerance only (zero fee allowed)' },
                {
                  label: 'Priority Reference Memo',
                  text: 'Prioritize matching exact invoice reference in transaction description',
                },
              ].map((chip, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    onSpecialInstructionsChange(
                      specialInstructions
                        ? `${specialInstructions.trim()}. ${chip.text}.`
                        : `${chip.text}.`
                    )
                  }}
                  className="text-[11px] px-2 py-0.5 rounded-md bg-muted/60 hover:bg-muted text-muted-foreground hover:text-foreground border border-border/70 transition-colors cursor-pointer"
                >
                  + {chip.label}
                </button>
              ))}
              {specialInstructions && (
                <button
                  type="button"
                  onClick={() => onSpecialInstructionsChange('')}
                  className="text-[10px] text-rose-500 hover:text-rose-600 px-1.5 py-0.5 ml-auto cursor-pointer"
                >
                  Clear Instructions
                </button>
              )}
            </div>
          </div>

          {/* Row 2: Fee Cut Percentage & Dollar Limit */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            {/* Fee Cut Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <Scale className="h-3.5 w-3.5 text-indigo-500" />
                Expected Fee Cut Tolerance (Layer 1 Check)
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'auto', label: 'Auto (5% Default)' },
                  { id: '1.0', label: '1.0%' },
                  { id: '1.5', label: '1.5%' },
                  { id: '2.0', label: '2.0%' },
                  { id: '2.5', label: '2.5%' },
                  { id: '3.0', label: '3.0%' },
                  { id: 'custom', label: 'Custom' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onFeeCutModeChange(opt.id as any)}
                    className={`text-xs px-2.5 py-1 rounded-lg border font-medium transition-all cursor-pointer ${
                      feeCutMode === opt.id
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                        : 'bg-background hover:bg-muted text-muted-foreground hover:text-foreground border-border'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {feeCutMode === 'custom' && (
                <div className="flex items-center gap-2 pt-1">
                  <Input
                    type="number"
                    step="0.1"
                    min="0"
                    max="25"
                    value={customFeePct}
                    onChange={(e) => onCustomFeePctChange(e.target.value)}
                    placeholder="e.g. 2.25"
                    className="w-24 text-xs h-8"
                  />
                  <span className="text-xs text-muted-foreground">% maximum fee allowance</span>
                </div>
              )}
            </div>

            {/* Absolute Dollar Ceiling (Layer 2) */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-indigo-500" />
                Absolute Fee Ceiling (Layer 2 Limit)
              </label>
              <div className="flex items-center gap-2">
                <div className="relative w-32">
                  <span className="absolute left-2.5 top-2 text-xs text-muted-foreground">$</span>
                  <Input
                    type="number"
                    step="1"
                    min="0"
                    value={maxFeeLimit}
                    onChange={(e) => onMaxFeeLimitChange(e.target.value)}
                    placeholder="100.00"
                    className="pl-6 text-xs h-8"
                  />
                </div>
                <span className="text-[11px] text-muted-foreground leading-tight">
                  Rejects shortfalls &gt; this amount even if percentage is small.
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Balance & Duplicate Match Audit Bar */}
      {auditReport && (
        <div className="pt-3 border-t border-border/60">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3 rounded-xl bg-muted/40 border border-border/80">
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="text-muted-foreground">Invoices Paid Sum:</span>
                <span className="font-semibold text-foreground font-mono">
                  {formatCurrency(auditReport.total_paid_invoices_amount)}
                </span>
              </div>
              <span>+ Partial receipts {formatCurrency(auditReport.total_partial_received ?? 0)}</span>
              <span>− Approved fees {formatCurrency(auditReport.total_approved_fees ?? 0)}</span>
              <div className="text-muted-foreground">vs</div>
              <div className="flex items-center gap-1.5">
                <span className="text-muted-foreground">Bank Deposits Sum:</span>
                <span className="font-semibold text-foreground font-mono">
                  {formatCurrency(auditReport.total_matched_transactions_amount)}
                </span>
              </div>
              <div className="flex items-center gap-1.5 pl-2 border-l border-border/80">
                <span className="text-muted-foreground">Difference:</span>
                <span
                  className={`font-mono font-bold ${
                    Math.abs(auditReport.paid_vs_matched_difference) < 0.01
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {Math.abs(auditReport.paid_vs_matched_difference) < 0.01
                    ? '$0.00 (Balanced)'
                    : `${formatCurrency(auditReport.paid_vs_matched_difference)} Unbalanced Gap`}
                </span>
              </div>
            </div>

            {/* Duplicate Match Status & Action */}
            <div className="flex flex-wrap items-center gap-2">
              {auditReport.duplicate_count === 0 ? (
                <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800 text-xs py-1 px-2.5 gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  <span>0 Duplicate Matches</span>
                </Badge>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="destructive" className="text-xs py-1 px-2.5 gap-1 animate-pulse">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    <span>{auditReport.duplicate_count} Duplicate Match Found!</span>
                  </Badge>
                  <Button
                    size="xs"
                    onClick={onResolveDuplicates}
                    disabled={resolvingDuplicates}
                    className="bg-rose-600 hover:bg-rose-500 text-white text-xs h-7 px-2.5 font-medium shadow-xs gap-1 cursor-pointer"
                  >
                    {resolvingDuplicates ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Wrench className="h-3 w-3" />
                    )}
                    <span>Auto-Resolve Duplicates</span>
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* If duplicates exist, show the detailed alert box */}
          {auditReport.duplicate_matches && auditReport.duplicate_matches.length > 0 && (
            <div className="mt-2.5 p-3 rounded-lg bg-rose-500/10 border border-rose-300 dark:border-rose-900/60 text-xs space-y-2">
              <div className="font-semibold text-rose-800 dark:text-rose-300 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
                  <span>Duplicate Match Alert: Single Bank Transaction mapped to multiple invoices</span>
                </div>
                <Button
                  size="xs"
                  onClick={onResolveDuplicates}
                  disabled={resolvingDuplicates}
                  className="bg-rose-600 hover:bg-rose-500 text-white text-xs h-6 px-2 font-medium cursor-pointer"
                >
                  Fix All Now
                </Button>
              </div>
              {auditReport.duplicate_matches.map((dup) => (
                <div
                  key={dup.ledger_id}
                  className="p-2.5 rounded bg-background border border-border/80 space-y-1"
                >
                  <div className="flex items-center justify-between text-foreground font-medium">
                    <span>
                      Ledger ID #{dup.ledger_id} ({formatCurrency(dup.ledger_amount)}) —{' '}
                      {dup.ledger_description}
                    </span>
                    <span className="text-rose-600 font-bold">
                      {dup.matched_invoice_ids.length} Duplicate Mappings
                    </span>
                  </div>
                  <div className="text-muted-foreground text-[11px] flex flex-wrap gap-2 pt-1">
                    {dup.matched_invoices.map((inv) => (
                      <span
                        key={inv.id}
                        className="px-2 py-0.5 rounded bg-muted font-mono border border-border/60"
                      >
                        Invoice #{inv.id} ({inv.invoice_number || 'INV'} • {formatCurrency(inv.amount)} •{' '}
                        {inv.status})
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </Card>
  )
}
