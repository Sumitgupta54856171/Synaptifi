import { Check, Lock, ExternalLink } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

interface PlanTiersGridProps {
  currentPlan: string
  subscribingPlan: string | null
  stripeLoading: boolean
  portalLoading: boolean
  onSubscribe: (planId: string) => void
  onStripeSubscribe: () => void
  onOpenStripePortal: () => void
}

export function PlanTiersGrid({
  currentPlan,
  subscribingPlan,
  stripeLoading,
  portalLoading,
  onSubscribe,
  onStripeSubscribe,
  onOpenStripePortal,
}: PlanTiersGridProps) {
  return (
    <div>
      <div className="text-center max-w-xl mx-auto space-y-2 mb-8">
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Available Subscription Tiers
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400">
          Automate invoice verification, cross-ledger matching, and CFO workflows with transparent pricing.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 min-[1460px]:grid-cols-4 gap-4 lg:gap-6">
        {/* 1. Starter Plan */}
        <div
          className={`rounded-2xl border p-6 flex flex-col justify-between transition-all bg-white dark:bg-zinc-900/60 shadow-sm ${
            currentPlan === 'starter'
              ? 'border-indigo-500 ring-2 ring-indigo-500/20'
              : 'border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700'
          }`}
        >
          <div className="space-y-5">
            <div className="flex flex-wrap gap-1 items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">Starter</h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                  For growing accounting teams
                </p>
              </div>
              {currentPlan === 'starter' && (
                <Badge className="bg-indigo-600 text-white text-[10px]">CURRENT</Badge>
              )}
            </div>

            <div className="flex items-baseline gap-1">
              <span className="text-3xl font-black text-slate-900 dark:text-white">$15</span>
              <span className="text-xs text-slate-500 dark:text-zinc-400">/ month</span>
              <span className="text-[11px] text-slate-400 ml-2">(₹1,250 INR)</span>
            </div>

            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-zinc-800/50 text-xs font-semibold text-slate-700 dark:text-zinc-300 flex flex-wrap gap-1 items-center justify-between">
              <span>Monthly Quota:</span>
              <span className="text-indigo-600 dark:text-indigo-400 font-bold">100 Invoices/mo</span>
            </div>

            <ul className="space-y-2.5 text-xs text-slate-600 dark:text-zinc-300">
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-emerald-500 shrink-0" />
                <span>Core AI Invoicing & Bank Matching</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-emerald-500 shrink-0" />
                <span>Payment Due & Invoice Reminders</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-emerald-500 shrink-0" />
                <span>Automated Vendor Email Notifications</span>
              </li>
              <li className="flex items-center gap-2 text-slate-400 dark:text-zinc-500">
                <Lock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span>No AI Multi-Invoice Split</span>
              </li>
              <li className="flex items-center gap-2 text-slate-400 dark:text-zinc-500">
                <Lock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span>No AI Duplicate Detection Suite</span>
              </li>
            </ul>
          </div>

          <div className="pt-6">
            <Button
              variant={currentPlan === 'starter' ? 'outline' : 'default'}
              disabled={currentPlan === 'starter' || subscribingPlan === 'starter'}
              onClick={() => onSubscribe('starter')}
              className="w-full text-xs font-bold h-10"
            >
              {currentPlan === 'starter'
                ? 'Active Plan'
                : subscribingPlan === 'starter'
                ? 'Generating Razorpay Link...'
                : 'Subscribe to Starter ($15)'}
            </Button>
          </div>
        </div>

        {/* 2. Pro Plan (Recommended / Most Popular) */}
        <div
          className={`rounded-2xl border p-6 flex flex-col justify-between transition-all bg-gradient-to-b from-indigo-50/50 to-white dark:from-indigo-950/20 dark:to-zinc-900/80 shadow-lg relative ${
            currentPlan === 'pro'
              ? 'border-indigo-500 ring-2 ring-indigo-500/20'
              : 'border-indigo-400/50 dark:border-indigo-500/40 hover:border-indigo-500'
          }`}
        >
          <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-extrabold uppercase tracking-wider shadow-md">
            Most Popular
          </div>

          <div className="space-y-5">
            <div className="flex flex-wrap gap-1 items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">Pro</h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">Full AI reconciliation power</p>
              </div>
              {currentPlan === 'pro' && (
                <Badge className="bg-indigo-600 text-white text-[10px]">CURRENT</Badge>
              )}
            </div>

            <div className="flex items-baseline gap-1">
              <span className="text-3xl font-black text-slate-900 dark:text-white">$49</span>
              <span className="text-xs text-slate-500 dark:text-zinc-400">/ month</span>
              <span className="text-[11px] text-slate-400 ml-2">(₹4,100 INR)</span>
            </div>

            <div className="p-2.5 rounded-lg bg-indigo-100/60 dark:bg-indigo-950/40 text-xs font-semibold text-indigo-900 dark:text-indigo-200 flex flex-wrap gap-1 items-center justify-between border border-indigo-200 dark:border-indigo-900/50">
              <span>Monthly Quota:</span>
              <span className="text-indigo-600 dark:text-indigo-400 font-bold">500 Invoices/mo</span>
            </div>

            <ul className="space-y-2.5 text-xs text-slate-600 dark:text-zinc-300">
              <li className="flex items-center gap-2 font-medium">
                <Check className="h-4 w-4 text-emerald-500 shrink-0" />
                <span>Full AI Autonomous Reconciliation Engine</span>
              </li>
              <li className="flex items-center gap-2 font-medium">
                <Check className="h-4 w-4 text-emerald-500 shrink-0" />
                <span>Multi-Agent Duplicate Match Detection</span>
              </li>
              <li className="flex items-center gap-2 font-medium">
                <Check className="h-4 w-4 text-emerald-500 shrink-0" />
                <span>AI Multi-Invoice Split & File Merge</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-emerald-500 shrink-0" />
                <span>5-Layer Shortfall & Banking Fee Protocol</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-emerald-500 shrink-0" />
                <span>Automated 48h Alert Center & Gmail SMTP</span>
              </li>
            </ul>
          </div>

          <div className="pt-6">
            <Button
              variant={currentPlan === 'pro' ? 'outline' : 'default'}
              disabled={currentPlan === 'pro' || subscribingPlan === 'pro'}
              onClick={() => onSubscribe('pro')}
              className="w-full text-xs font-bold h-10 bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-500/20"
            >
              {currentPlan === 'pro'
                ? 'Active Plan'
                : subscribingPlan === 'pro'
                ? 'Generating Razorpay Link...'
                : 'Subscribe to Pro ($49)'}
            </Button>
          </div>
        </div>

        {/* 3. Enterprise Plan */}
        <div
          className={`rounded-2xl border p-6 flex flex-col justify-between transition-all bg-white dark:bg-zinc-900/60 shadow-sm ${
            currentPlan === 'enterprise'
              ? 'border-indigo-500 ring-2 ring-indigo-500/20'
              : 'border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700'
          }`}
        >
          <div className="space-y-5">
            <div className="flex flex-wrap gap-1 items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">Enterprise</h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">High volume autonomous finance</p>
              </div>
              {currentPlan === 'enterprise' && (
                <Badge className="bg-indigo-600 text-white text-[10px]">CURRENT</Badge>
              )}
            </div>

            <div className="flex items-baseline gap-1">
              <span className="text-3xl font-black text-slate-900 dark:text-white">$199</span>
              <span className="text-xs text-slate-500 dark:text-zinc-400">/ month</span>
              <span className="text-[11px] text-slate-400 ml-2">(₹16,500 INR)</span>
            </div>

            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-zinc-800/50 text-xs font-semibold text-slate-700 dark:text-zinc-300 flex flex-wrap gap-1 items-center justify-between">
              <span>Monthly Quota:</span>
              <span className="text-indigo-600 dark:text-indigo-400 font-bold">5,000 Invoices/mo</span>
            </div>

            <ul className="space-y-2.5 text-xs text-slate-600 dark:text-zinc-300">
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-emerald-500 shrink-0" />
                <span>Everything in Pro with 5,000 Invoices/mo</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-emerald-500 shrink-0" />
                <span>Automated Continuous File Ingestion</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-emerald-500 shrink-0" />
                <span>Custom Shortfall & Vendor Rules Engine</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-emerald-500 shrink-0" />
                <span>Unlimited Audit Trails & Export History</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-emerald-500 shrink-0" />
                <span>Dedicated Account Manager & SLA Support</span>
              </li>
            </ul>
          </div>

          <div className="pt-6">
            <Button
              variant={currentPlan === 'enterprise' ? 'outline' : 'default'}
              disabled={currentPlan === 'enterprise' || subscribingPlan === 'enterprise'}
              onClick={() => onSubscribe('enterprise')}
              className="w-full text-xs font-bold h-10"
            >
              {currentPlan === 'enterprise'
                ? 'Active Plan'
                : subscribingPlan === 'enterprise'
                ? 'Generating Razorpay Link...'
                : 'Subscribe to Enterprise ($199)'}
            </Button>
          </div>
        </div>

        {/* 4. Business Plan (Multi-Company & RBAC Powered) */}
        <div
          className={`rounded-2xl border p-6 flex flex-col justify-between transition-all bg-gradient-to-b from-purple-50/60 to-white dark:from-purple-950/30 dark:to-zinc-900/90 shadow-lg relative ${
            currentPlan === 'business'
              ? 'border-purple-500 ring-2 ring-purple-500/20'
              : 'border-purple-400/50 dark:border-purple-500/40 hover:border-purple-500'
          }`}
        >
          <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-purple-600 text-white text-[10px] font-extrabold uppercase tracking-wider shadow-md">
            Multi-Company &amp; Team
          </div>

          <div className="space-y-5">
            <div className="flex flex-wrap gap-1 items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">Business</h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">Multi-company, 20 seats &amp; RBAC</p>
              </div>
              {currentPlan === 'business' && (
                <Badge className="bg-purple-600 text-white text-[10px]">CURRENT</Badge>
              )}
            </div>

            <div className="flex items-baseline gap-1">
              <span className="text-3xl font-black text-slate-900 dark:text-white">$300</span>
              <span className="text-xs text-slate-500 dark:text-zinc-400">/ month</span>
              <Badge
                variant="outline"
                className="text-[10px] ml-2 font-mono bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/30"
              >
                Stripe Billing
              </Badge>
            </div>

            <div className="p-2.5 rounded-lg bg-purple-100/60 dark:bg-purple-950/40 text-xs font-semibold text-purple-900 dark:text-indigo-200 flex flex-wrap gap-1 items-center justify-between border border-purple-200 dark:border-purple-900/50">
              <span>Monthly Quota:</span>
              <span className="text-purple-600 dark:text-purple-400 font-bold">3,000 Invoices/mo</span>
            </div>

            <ul className="space-y-2.5 text-xs text-slate-600 dark:text-zinc-300">
              <li className="flex items-center gap-2 font-medium">
                <Check className="h-4 w-4 text-purple-500 shrink-0" />
                <span><strong>Up to 10 Legal Entities</strong> (Multi-Company)</span>
              </li>
              <li className="flex items-center gap-2 font-medium">
                <Check className="h-4 w-4 text-purple-500 shrink-0" />
                <span><strong>Up to 20 Team Seats</strong> &amp; Collaborator Invites</span>
              </li>
              <li className="flex items-center gap-2 font-medium">
                <Check className="h-4 w-4 text-purple-500 shrink-0" />
                <span><strong>6 System Roles</strong> + Custom RBAC Roles</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-purple-500 shrink-0" />
                <span>3,000 AI Reconciliations &amp; Bank Rows/mo</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-purple-500 shrink-0" />
                <span>500 AI Searches (Invoices &amp; Ledger) &amp; 10,000 Emails</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-purple-500 shrink-0" />
                <span>Append-Only Security Audit Trail (SOC2)</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-purple-500 shrink-0" />
                <span>Developer API Keys &amp; Outbound Webhooks</span>
              </li>
            </ul>
          </div>

          <div className="pt-6 space-y-2">
            <Button
              variant={currentPlan === 'business' ? 'outline' : 'default'}
              disabled={currentPlan === 'business' || stripeLoading}
              onClick={onStripeSubscribe}
              className="w-full text-xs font-bold h-10 bg-purple-600 hover:bg-purple-700 text-white shadow-md shadow-purple-500/20"
            >
              {currentPlan === 'business'
                ? 'Active Plan'
                : stripeLoading
                ? 'Opening Stripe Checkout...'
                : 'Subscribe with Stripe ($300/mo)'}
            </Button>
            {currentPlan === 'business' && (
              <Button
                variant="outline"
                size="sm"
                onClick={onOpenStripePortal}
                disabled={portalLoading}
                className="w-full text-xs text-purple-600 dark:text-purple-400 border-purple-300 dark:border-purple-800 hover:bg-purple-50 dark:hover:bg-purple-950/40"
              >
                <ExternalLink className="h-3 w-3 mr-1" />
                {portalLoading ? 'Opening...' : 'Stripe Customer Portal'}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
