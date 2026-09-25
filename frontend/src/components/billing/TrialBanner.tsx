import { Sparkles } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

interface TrialBannerProps {
  currentPlan: string
  onUpgradePro: () => void
}

export function TrialBanner({ currentPlan, onUpgradePro }: TrialBannerProps) {
  return (
    <div className="p-4 sm:p-5 rounded-xl border border-dashed border-amber-500/40 bg-amber-500/5 dark:bg-amber-950/10">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-500" />
            <h3 className="text-sm font-bold text-amber-800 dark:text-amber-300">
              3-Day Free Trial Notice (50 Free Invoices for AI Reconciliation)
            </h3>
          </div>
          <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed max-w-3xl">
            The free trial gives you <strong>50 free invoices</strong> to test our autonomous AI reconciliation engine. 
            To maintain trial integrity, advanced features like <strong>Duplicate Match Review</strong>, <strong>Multi-Invoice Merging</strong>, <strong>48-Hour Alert Center</strong>, and <strong>Automated Email Dispatch</strong> are restricted during the trial and unlock immediately upon upgrading to Pro or Enterprise.
          </p>
        </div>

        {currentPlan !== 'trial' ? (
          <Badge
            variant="outline"
            className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 shrink-0"
          >
            Paid Plan Active
          </Badge>
        ) : (
          <Button
            size="sm"
            onClick={onUpgradePro}
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs shrink-0 h-9 px-4"
          >
            Upgrade to Pro ($49/mo)
          </Button>
        )}
      </div>
    </div>
  )
}
