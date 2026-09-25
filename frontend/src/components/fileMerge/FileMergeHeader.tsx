import React from 'react'
import { Files, Lock, FileText, Landmark } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import type { BillingStatusResponse } from '../../types'

interface FileMergeHeaderProps {
  mergeType: 'invoices' | 'bank_ledger'
  onMergeTypeChange: (type: 'invoices' | 'bank_ledger') => void
  billingStatus: BillingStatusResponse | null | undefined
}

export const FileMergeHeader: React.FC<FileMergeHeaderProps> = ({
  mergeType,
  onMergeTypeChange,
  billingStatus,
}) => {
  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-border/40 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-xl bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Files className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
                File Merge & Consolidation
                <Badge variant="outline" className="bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800">
                  Universal Combiner
                </Badge>
              </h1>
              <p className="text-sm text-muted-foreground">
                Combine 2 or more invoice files or bank statements into a single, standardized CSV or direct database upload.
              </p>
            </div>
          </div>
        </div>

        {/* Mode Selector Buttons */}
        <div className="flex items-center gap-1.5 p-1 bg-muted rounded-xl border border-border/60">
          <button
            type="button"
            onClick={() => onMergeTypeChange('invoices')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
              mergeType === 'invoices'
                ? 'bg-background text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            Merge Invoices
          </button>
          <button
            type="button"
            onClick={() => onMergeTypeChange('bank_ledger')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
              mergeType === 'bank_ledger'
                ? 'bg-background text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Landmark className="h-3.5 w-3.5" />
            Merge Bank Ledger
          </button>
        </div>
      </div>

      {/* Pro Plan Feature Gate Notice */}
      {billingStatus && (billingStatus.current_plan_id === 'trial' || billingStatus.current_plan_id === 'starter') && (
        <div className="p-4 rounded-xl border border-amber-500/40 bg-gradient-to-r from-amber-500/10 via-indigo-500/5 to-transparent flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-amber-500/20 text-amber-500 shrink-0">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-foreground flex items-center gap-2">
                <span>Multi-File Ingestion & Merging is a Pro & Enterprise Feature</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400 font-semibold">
                  {billingStatus.current_plan_id === 'trial' ? 'Free Trial (Locked)' : 'Starter Plan (Locked)'}
                </span>
              </h4>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                The Free Trial is dedicated to 50 free invoices for AI reconciliation. Multi-file dataset consolidation requires a Pro ($49/mo) or Enterprise subscription.
              </p>
            </div>
          </div>
          <a
            href="/billing"
            className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shrink-0 transition-colors"
          >
            Upgrade to Pro ($49/mo)
          </a>
        </div>
      )}
    </div>
  )
}
