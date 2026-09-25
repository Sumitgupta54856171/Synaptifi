import { CreditCard, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

interface BillingHeaderProps {
  isTrial: boolean
  portalLoading: boolean
  isRefreshing: boolean
  onOpenPortal: () => void
  onRefresh: () => void
  onResetTrial: () => void
}

export function BillingHeader({
  isTrial,
  portalLoading,
  isRefreshing,
  onOpenPortal,
  onRefresh,
  onResetTrial,
}: BillingHeaderProps) {
  return (
    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 dark:border-zinc-800 pb-6">
      <div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Subscription & Usage Billing
          </h1>
          <Badge
            variant="outline"
            className="bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/30 text-xs px-2.5 py-0.5"
          >
            Razorpay 3-Tier
          </Badge>
        </div>
        <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
          Choose the right subscription tier for your finance operations or manage active quota.
        </p>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <Button
          variant="outline"
          size="sm"
          onClick={onOpenPortal}
          disabled={portalLoading}
          className="border-indigo-500/30 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 text-xs gap-1.5 h-9 px-3"
        >
          <CreditCard className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">
            {portalLoading ? 'Opening Portal...' : 'Stripe Portal'}
          </span>
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={onRefresh}
          disabled={isRefreshing}
          className="border-slate-300 dark:border-zinc-700 text-xs gap-1.5 h-9 px-3"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">Refresh</span>
        </Button>

        {isTrial && (
          <Button
            size="sm"
            onClick={onResetTrial}
            variant="secondary"
            className="text-xs bg-slate-200 dark:bg-zinc-800 hover:bg-slate-300 dark:hover:bg-zinc-700 text-slate-900 dark:text-zinc-100 h-9 px-3"
          >
            Reset Trial
          </Button>
        )}
      </div>
    </div>
  )
}
