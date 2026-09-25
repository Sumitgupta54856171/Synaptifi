import { CheckCircle2, AlertCircle, Clock } from 'lucide-react'
import type { BillingStatusResponse } from '../../types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

interface CurrentPlanCardProps {
  status: BillingStatusResponse
  simulating: boolean
  onSimulateWebhook: (planId: string) => void
}

export function CurrentPlanCard({
  status,
  simulating,
  onSimulateWebhook,
}: CurrentPlanCardProps) {
  const isTrial = status.is_trial ?? true
  const usagePercentage = status.usage_percentage ?? 0
  const invoicesLeft = status.invoices_remaining ?? 0
  const isLimitReached = status.is_limit_reached ?? false

  return (
    <div className="p-6 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-950 text-white border border-slate-800 shadow-xl relative overflow-hidden">
      <div className="absolute -right-16 -top-16 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative z-10">
        {/* Left: Current Plan Status */}
        <div className="space-y-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Current Plan
          </span>
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-bold capitalize text-white">
              {status.plan_name}
            </h2>
            <Badge
              className={
                status.subscription_status === 'active'
                  ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                  : status.subscription_status === 'trialing'
                  ? 'bg-amber-500/20 text-amber-400 border-amber-500/30'
                  : 'bg-rose-500/20 text-rose-400 border-rose-500/30'
              }
            >
              {status.subscription_status.toUpperCase()}
            </Badge>
          </div>

          {isTrial ? (
            <div className="flex items-center gap-2 text-xs text-amber-300 pt-1">
              <Clock className="h-4 w-4 shrink-0" />
              <span>
                {status.trial_days_remaining ?? 0} days, {status.trial_hours_remaining ?? 0} hours remaining in Free Trial
              </span>
            </div>
          ) : (
            <p className="text-xs text-slate-400">
              Renews automatically via Razorpay Subscriptions.
            </p>
          )}
        </div>

        {/* Middle: Usage Progress Bar */}
        <div className="space-y-2 md:border-x md:border-slate-800 md:px-6">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400 font-medium">Invoices Processed</span>
            <span className="font-bold text-white">
              {status.invoices_processed_count} / {status.invoices_limit}
            </span>
          </div>

          {/* Progress track */}
          <div className="w-full bg-slate-800 rounded-full h-3 overflow-hidden p-0.5">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                usagePercentage >= 100
                  ? 'bg-rose-500'
                  : usagePercentage >= 80
                  ? 'bg-amber-500'
                  : 'bg-indigo-500'
              }`}
              style={{ width: `${Math.min(100, Math.max(2, usagePercentage))}%` }}
            />
          </div>

          <div className="flex justify-between items-center text-[11px] text-slate-400 pt-0.5">
            <span>{usagePercentage}% used</span>
            <span className="font-semibold text-emerald-400">{invoicesLeft} available</span>
          </div>
        </div>

        {/* Right: Quick Action & Status Warning */}
        <div className="flex flex-col justify-center items-start md:items-end space-y-2">
          {isLimitReached ? (
            <div className="flex items-center gap-2 text-rose-400 text-xs font-semibold bg-rose-500/10 px-3 py-1.5 rounded-lg border border-rose-500/20">
              <AlertCircle className="h-4 w-4" />
              <span>Invoice Limit Reached — Upgrade to proceed</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold bg-emerald-500/10 px-3 py-1.5 rounded-lg border border-emerald-500/20">
              <CheckCircle2 className="h-4 w-4" />
              <span>Quota Active & Ready</span>
            </div>
          )}

          {/* Sandbox Quick Simulator */}
          <div className="flex flex-wrap items-center gap-2 pt-2">
            <span className="text-[11px] text-slate-400">Dev Sandbox:</span>
            <Button
              size="sm"
              variant="outline"
              disabled={simulating}
              onClick={() => onSimulateWebhook('pro')}
              className="h-7 text-[11px] bg-slate-800/80 border-slate-700 text-slate-200 hover:bg-slate-700"
            >
              Simulate Pro
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={simulating}
              onClick={() => onSimulateWebhook('business')}
              className="h-7 text-[11px] bg-purple-900/60 border-purple-700 text-purple-200 hover:bg-purple-800"
            >
              Simulate Business ($300)
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
