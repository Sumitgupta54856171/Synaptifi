import { useEffect, useState } from 'react'
import {
  CheckCircle2,
  XCircle,
  AlertCircle,
  Clock,
  Sparkles,
  RefreshCw,
  Check,
  Lock,
  History,
  Download,
  Receipt,
  Copy,
  FileText,
  Calendar,
  CreditCard,
  ExternalLink,
} from 'lucide-react'
import {
  fetchBillingStatus,
  startFreeTrial,
  subscribeToPlan,
  simulateWebhook,
  fetchSubscriptionHistory,
  createStripeCheckoutSession,
  createStripePortalSession,
} from '../services/api'
import type { BillingStatusResponse, SubscriptionHistoryItem } from '../types'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { toast } from 'sonner'

export function BillingPage() {
  const [status, setStatus] = useState<BillingStatusResponse | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [subscribingPlan, setSubscribingPlan] = useState<string | null>(null)
  const [simulating, setSimulating] = useState<boolean>(false)
  const [stripeLoading, setStripeLoading] = useState<boolean>(false)
  const [portalLoading, setPortalLoading] = useState<boolean>(false)

  // Subscription History State
  const [history, setHistory] = useState<SubscriptionHistoryItem[]>([])
  const [historyLoading, setHistoryLoading] = useState<boolean>(true)
  const [selectedReceipt, setSelectedReceipt] = useState<SubscriptionHistoryItem | null>(null)
  const [copiedRef, setCopiedRef] = useState<string | null>(null)

  const loadBillingData = async () => {
    try {
      setLoading(true)
      const statusData = await fetchBillingStatus()
      setStatus(statusData)
    } catch (err: any) {
      toast.error('Failed to load subscription details: ' + (err.message || err))
    } finally {
      setLoading(false)
    }
  }

  const loadHistoryData = async () => {
    try {
      setHistoryLoading(true)
      const res = await fetchSubscriptionHistory()
      setHistory(res.items || [])
    } catch (err: any) {
      console.error('Failed to load subscription history:', err)
    } finally {
      setHistoryLoading(false)
    }
  }

  useEffect(() => {
    loadBillingData()
    loadHistoryData()
  }, [])

  const copyPaymentRef = (ref: string) => {
    navigator.clipboard.writeText(ref)
    setCopiedRef(ref)
    toast.success('Reference copied to clipboard')
    setTimeout(() => setCopiedRef(null), 2000)
  }

  const handleExportHistoryCSV = () => {
    if (!history.length) {
      toast.info('No subscription history records to export')
      return
    }
    const headers = ['Cycle ID', 'Plan Name', 'Amount (USD)', 'Amount (INR)', 'Status', 'Processed Invoices', 'Quota Limit', 'Cycle Start', 'Cycle End', 'Payment Reference', 'Payment Method']
    const rows = history.map((item) => [
      item.id,
      item.plan_name,
      `$${item.amount_usd}`,
      `₹${item.amount_inr}`,
      item.status.toUpperCase(),
      item.invoices_processed_count,
      item.invoices_limit,
      item.billing_cycle_start ? new Date(item.billing_cycle_start).toLocaleDateString() : 'N/A',
      item.billing_cycle_end ? new Date(item.billing_cycle_end).toLocaleDateString() : 'N/A',
      item.payment_reference,
      item.payment_method,
    ])
    const csvContent = [headers.join(','), ...rows.map((r) => r.map((cell) => `"${cell}"`).join(','))].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', `synaptifi_subscription_history_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    toast.success('Subscription History Exported', { description: `${history.length} billing records downloaded.` })
  }

  const handleSubscribe = async (planId: string) => {
    try {
      setSubscribingPlan(planId)
      toast.info(`Generating secure Razorpay subscription for ${planId.toUpperCase()}...`)
      const res = await subscribeToPlan(planId)
      
      toast.success(`Razorpay checkout generated: ${res.payment_link_id}`, {
        description: 'Opening checkout portal...',
      })

      // Open Razorpay hosted payment link in popup or new tab
      if (res.payment_url) {
        window.open(res.payment_url, '_blank', 'noopener,noreferrer')
      }
    } catch (err: any) {
      toast.error(err.message || 'Subscription failed to initialize')
    } finally {
      setSubscribingPlan(null)
    }
  }

  const handleStripeSubscribe = async () => {
    try {
      setStripeLoading(true)
      toast.info('Initializing secure Stripe Checkout session ($300/mo)...')
      const res = await createStripeCheckoutSession({ plan_id: 'business' })
      if (res.checkout_url) {
        window.location.href = res.checkout_url
      } else {
        toast.error('No checkout URL returned from Stripe')
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to initialize Stripe checkout')
    } finally {
      setStripeLoading(false)
    }
  }

  const handleOpenStripePortal = async () => {
    try {
      setPortalLoading(true)
      toast.info('Opening Stripe Customer Portal...')
      const res = await createStripePortalSession()
      if (res.portal_url) {
        window.location.href = res.portal_url
      } else {
        toast.error('No portal URL returned')
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to open customer portal')
    } finally {
      setPortalLoading(false)
    }
  }

  const handleStartTrial = async () => {
    try {
      setLoading(true)
      const res = await startFreeTrial()
      setStatus(res)
      toast.success('3-Day Free Trial Activated!', {
        description: 'You have 50 free invoices for autonomous AI reconciliation.',
      })
      await loadHistoryData()
    } catch (err: any) {
      toast.error('Could not start trial: ' + (err.message || err))
    } finally {
      setLoading(false)
    }
  }

  const handleSimulateWebhook = async (planId: string) => {
    try {
      setSimulating(true)
      await simulateWebhook('subscription.charged', planId)
      toast.success(`Razorpay webhook simulated for ${planId.toUpperCase()}!`, {
        description: 'Plan upgraded and monthly usage quota reset.',
      })
      await loadBillingData()
      await loadHistoryData()
    } catch (err: any) {
      toast.error('Simulation failed: ' + (err.message || err))
    } finally {
      setSimulating(false)
    }
  }

  if (loading && !status) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[500px] space-y-4">
        <RefreshCw className="h-8 w-8 text-indigo-500 animate-spin" />
        <p className="text-sm text-slate-500 dark:text-zinc-400 font-medium">Loading subscription plans & Razorpay portal...</p>
      </div>
    )
  }

  const currentPlan = status?.current_plan_id || 'trial'
  const isTrial = status?.is_trial ?? true
  const usagePercentage = status?.usage_percentage ?? 0
  const invoicesLeft = status?.invoices_remaining ?? 0
  const isLimitReached = status?.is_limit_reached ?? false

  return (
    <div className="workspace-page space-y-8 pb-12">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-zinc-800 pb-6">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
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

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={handleOpenStripePortal}
            disabled={portalLoading}
            className="border-indigo-500/30 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 text-xs gap-1.5"
          >
            <CreditCard className="h-3.5 w-3.5" />
            {portalLoading ? 'Opening Portal...' : 'Stripe Customer Portal'}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={loadBillingData}
            className="border-slate-300 dark:border-zinc-700 text-xs gap-1.5"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Usage
          </Button>

          {isTrial && (
            <Button
              size="sm"
              onClick={handleStartTrial}
              variant="secondary"
              className="text-xs bg-slate-200 dark:bg-zinc-800 hover:bg-slate-300 dark:hover:bg-zinc-700 text-slate-900 dark:text-zinc-100"
            >
              Reset 3-Day Trial
            </Button>
          )}
        </div>
      </div>

      {/* Active Quota & Plan Overview Card */}
      {status && (
        <div className="p-6 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-950 text-white border border-slate-800 shadow-xl relative overflow-hidden">
          <div className="absolute -right-16 -top-16 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative z-10">
            {/* Left: Current Plan Status */}
            <div className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Current Plan</span>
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
                  onClick={() => handleSimulateWebhook('pro')}
                  className="h-7 text-[11px] bg-slate-800/80 border-slate-700 text-slate-200 hover:bg-slate-700"
                >
                  Simulate Pro
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={simulating}
                  onClick={() => handleSimulateWebhook('business')}
                  className="h-7 text-[11px] bg-purple-900/60 border-purple-700 text-purple-200 hover:bg-purple-800"
                >
                  Simulate Business ($300)
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3-Day Free Trial Special Banner */}
      <div className="p-5 rounded-xl border border-dashed border-amber-500/40 bg-amber-500/5 dark:bg-amber-950/10">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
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
            <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 shrink-0">
              Paid Plan Active
            </Badge>
          ) : (
            <Button
              size="sm"
              onClick={() => handleSubscribe('pro')}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs shrink-0"
            >
              Upgrade to Pro ($49/mo)
            </Button>
          )}
        </div>
      </div>

      {/* 3-Tier Subscription Pricing Cards */}
      <div>
        <div className="text-center max-w-xl mx-auto space-y-2 mb-8">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Available Subscription Tiers
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400">
            Automate invoice verification, cross-ledger matching, and CFO workflows with transparent pricing.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* 1. Starter Plan */}
          <div className={`rounded-2xl border p-6 flex flex-col justify-between transition-all bg-white dark:bg-zinc-900/60 shadow-sm ${
            currentPlan === 'starter'
              ? 'border-indigo-500 ring-2 ring-indigo-500/20'
              : 'border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700'
          }`}>
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">Starter</h3>
                  <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">For growing accounting teams</p>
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

              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-zinc-800/50 text-xs font-semibold text-slate-700 dark:text-zinc-300 flex items-center justify-between">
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
                onClick={() => handleSubscribe('starter')}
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
          <div className={`rounded-2xl border p-6 flex flex-col justify-between transition-all bg-gradient-to-b from-indigo-50/50 to-white dark:from-indigo-950/20 dark:to-zinc-900/80 shadow-lg relative ${
            currentPlan === 'pro'
              ? 'border-indigo-500 ring-2 ring-indigo-500/20'
              : 'border-indigo-400/50 dark:border-indigo-500/40 hover:border-indigo-500'
          }`}>
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-extrabold uppercase tracking-wider shadow-md">
              Most Popular
            </div>

            <div className="space-y-5">
              <div className="flex items-center justify-between">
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

              <div className="p-2.5 rounded-lg bg-indigo-100/60 dark:bg-indigo-950/40 text-xs font-semibold text-indigo-900 dark:text-indigo-200 flex items-center justify-between border border-indigo-200 dark:border-indigo-900/50">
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
                onClick={() => handleSubscribe('pro')}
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
          <div className={`rounded-2xl border p-6 flex flex-col justify-between transition-all bg-white dark:bg-zinc-900/60 shadow-sm ${
            currentPlan === 'enterprise'
              ? 'border-indigo-500 ring-2 ring-indigo-500/20'
              : 'border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700'
          }`}>
            <div className="space-y-5">
              <div className="flex items-center justify-between">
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

              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-zinc-800/50 text-xs font-semibold text-slate-700 dark:text-zinc-300 flex items-center justify-between">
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
                onClick={() => handleSubscribe('enterprise')}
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
          <div className={`rounded-2xl border p-6 flex flex-col justify-between transition-all bg-gradient-to-b from-purple-50/60 to-white dark:from-purple-950/30 dark:to-zinc-900/90 shadow-lg relative ${
            currentPlan === 'business'
              ? 'border-purple-500 ring-2 ring-purple-500/20'
              : 'border-purple-400/50 dark:border-purple-500/40 hover:border-purple-500'
          }`}>
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-purple-600 text-white text-[10px] font-extrabold uppercase tracking-wider shadow-md">
              Multi-Company &amp; Team
            </div>

            <div className="space-y-5">
              <div className="flex items-center justify-between">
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
                <Badge variant="outline" className="text-[10px] ml-2 font-mono bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/30">
                  Stripe Billing
                </Badge>
              </div>

              <div className="p-2.5 rounded-lg bg-purple-100/60 dark:bg-purple-950/40 text-xs font-semibold text-purple-900 dark:text-purple-200 flex items-center justify-between border border-purple-200 dark:border-purple-900/50">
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
                onClick={handleStripeSubscribe}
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
                  onClick={handleOpenStripePortal}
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

      {/* ========================================================================= */}
      {/* SUBSCRIPTION & BILLING CYCLE HISTORY                                       */}
      {/* ========================================================================= */}
      <div className="mt-12 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/40 p-6 space-y-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-zinc-800 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-xl bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <History className="h-4 w-4" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Subscription &amp; Billing History
              </h3>
              <Badge variant="outline" className="text-[10px] font-mono">
                {history.length} {history.length === 1 ? 'Cycle' : 'Cycles'} Recorded
              </Badge>
            </div>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
              Audit trail of active and historic billing cycles, invoice quotas, payment references, and tax receipts.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportHistoryCSV}
              disabled={!history.length}
              className="h-8 text-xs gap-1.5 border-slate-200 dark:border-zinc-700"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                loadBillingData()
                loadHistoryData()
                toast.success('Subscription records refreshed')
              }}
              className="h-8 text-xs gap-1.5 border-slate-200 dark:border-zinc-700"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Refresh</span>
            </Button>
          </div>
        </div>

        {/* Mini KPI Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-800/40 border border-slate-100 dark:border-zinc-800">
            <p className="text-[10px] font-mono text-slate-400 dark:text-zinc-400">TOTAL CYCLES</p>
            <p className="text-lg font-extrabold text-slate-900 dark:text-white mt-0.5">
              {history.length}
            </p>
            <p className="text-[10px] text-slate-500">Continuous tracking</p>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-800/40 border border-slate-100 dark:border-zinc-800">
            <p className="text-[10px] font-mono text-slate-400 dark:text-zinc-400">INVOICES PROCESSED</p>
            <p className="text-lg font-extrabold text-indigo-600 dark:text-indigo-400 mt-0.5">
              {history.reduce((acc, curr) => acc + (curr.invoices_processed_count || 0), 0)}
            </p>
            <p className="text-[10px] text-slate-500">Across all cycles</p>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-800/40 border border-slate-100 dark:border-zinc-800">
            <p className="text-[10px] font-mono text-slate-400 dark:text-zinc-400">CURRENT TIER</p>
            <p className="text-lg font-extrabold text-slate-900 dark:text-white mt-0.5 capitalize">
              {status?.plan_name || 'Free Trial'}
            </p>
            <p className="text-[10px] text-emerald-600 font-semibold">Active &amp; verified</p>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-800/40 border border-slate-100 dark:border-zinc-800">
            <p className="text-[10px] font-mono text-slate-400 dark:text-zinc-400">PAYMENT GATEWAY</p>
            <p className="text-lg font-extrabold text-slate-900 dark:text-white mt-0.5">
              Razorpay B2B
            </p>
            <p className="text-[10px] text-slate-500">HMAC-SHA256 verified</p>
          </div>
        </div>

        {/* History Records Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-zinc-800">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800/60 text-slate-500 dark:text-zinc-400 font-mono uppercase text-[10.5px]">
                <th className="py-3 px-4">Billing Period</th>
                <th className="py-3 px-4">Subscription Plan</th>
                <th className="py-3 px-4">Amount</th>
                <th className="py-3 px-4">Usage &amp; Invoices</th>
                <th className="py-3 px-4">Reference &amp; Method</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Receipt / Tax Invoice</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/60 bg-white dark:bg-zinc-900/30">
              {historyLoading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400 dark:text-zinc-500">
                    <RefreshCw className="h-5 w-5 animate-spin mx-auto mb-2 text-indigo-500" />
                    <span>Loading subscription history records...</span>
                  </td>
                </tr>
              ) : history.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400 dark:text-zinc-500 space-y-1">
                    <FileText className="h-6 w-6 mx-auto text-slate-300 dark:text-zinc-600 mb-1" />
                    <p className="font-semibold text-slate-700 dark:text-zinc-300">No past subscription cycles recorded yet</p>
                    <p className="text-[11px]">Your active cycle and subscription changes will be cataloged here automatically.</p>
                  </td>
                </tr>
              ) : (
                history.map((item) => {
                  const isActive = item.status === 'active' || item.status === 'trialing'
                  const usagePct = item.invoices_limit > 0
                    ? Math.min(100, Math.round((item.invoices_processed_count / item.invoices_limit) * 100))
                    : 0

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition-colors">
                      {/* Period */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 font-medium text-slate-800 dark:text-zinc-200">
                          <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span>
                            {item.billing_cycle_start
                              ? new Date(item.billing_cycle_start).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
                              : 'N/A'}
                          </span>
                          <span className="text-slate-400">→</span>
                          <span>
                            {item.billing_cycle_end
                              ? new Date(item.billing_cycle_end).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
                              : 'N/A'}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-400 block mt-0.5">
                          Created: {new Date(item.created_at).toLocaleDateString()}
                        </span>
                      </td>

                      {/* Plan */}
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                        <div className="flex items-center gap-1.5">
                          <Badge
                            variant="outline"
                            className={
                              item.plan_id === 'enterprise'
                                ? 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300'
                                : item.plan_id === 'pro'
                                ? 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300'
                                : item.plan_id === 'starter'
                                ? 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300'
                                : 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-zinc-800 dark:text-zinc-300'
                            }
                          >
                            {item.plan_name}
                          </Badge>
                        </div>
                      </td>

                      {/* Amount */}
                      <td className="py-3 px-4">
                        <span className="font-extrabold text-slate-900 dark:text-white">
                          ${item.amount_usd.toFixed(2)}
                        </span>
                        {item.amount_inr > 0 && (
                          <span className="text-[10px] text-slate-400 block mt-0.5">
                            (₹{item.amount_inr.toLocaleString()} INR)
                          </span>
                        )}
                      </td>

                      {/* Usage */}
                      <td className="py-3 px-4 min-w-[140px]">
                        <div className="flex items-center justify-between text-[11px] mb-1">
                          <span className="font-medium text-slate-700 dark:text-zinc-300">
                            {item.invoices_processed_count} / {item.invoices_limit}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">{usagePct}%</span>
                        </div>
                        <div className="w-full bg-slate-100 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              usagePct >= 90
                                ? 'bg-rose-500'
                                : usagePct >= 70
                                ? 'bg-amber-500'
                                : 'bg-indigo-600 dark:bg-indigo-500'
                            }`}
                            style={{ width: `${usagePct}%` }}
                          />
                        </div>
                      </td>

                      {/* Reference & Method */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[11px] text-slate-600 dark:text-zinc-300 truncate max-w-[130px]">
                            {item.payment_reference}
                          </span>
                          <button
                            onClick={() => copyPaymentRef(item.payment_reference)}
                            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-400 hover:text-slate-600 transition-colors"
                            title="Copy Payment Reference"
                          >
                            {copiedRef === item.payment_reference ? (
                              <Check className="h-3 w-3 text-emerald-600" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                          </button>
                        </div>
                        <span className="text-[10px] text-slate-400 block mt-0.5">
                          {item.payment_method}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4">
                        <Badge
                          variant="outline"
                          className={
                            isActive
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 gap-1'
                              : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-zinc-800 dark:text-zinc-400'
                          }
                        >
                          {isActive && <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />}
                          <span className="capitalize">{item.status}</span>
                        </Badge>
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedReceipt(item)}
                          className="h-7 text-xs font-semibold gap-1.5 text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                        >
                          <Receipt className="h-3.5 w-3.5" />
                          <span>View Receipt</span>
                        </Button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* TAX INVOICE & RECEIPT MODAL                                               */}
      {/* ========================================================================= */}
      {selectedReceipt && (
        <Dialog open={true} onOpenChange={() => setSelectedReceipt(null)}>
          <DialogContent className="max-w-md p-6 bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 rounded-2xl space-y-5">
            <DialogHeader className="border-b border-slate-100 dark:border-zinc-800 pb-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
                    <Receipt className="h-5 w-5" />
                  </div>
                  <div>
                    <DialogTitle className="text-base font-bold text-slate-900 dark:text-white">
                      Tax Invoice &amp; Payment Receipt
                    </DialogTitle>
                    <DialogDescription className="text-xs text-slate-500 dark:text-zinc-400">
                      Official transaction record for enterprise tax compliance.
                    </DialogDescription>
                  </div>
                </div>
              </div>
            </DialogHeader>

            {/* Receipt Body */}
            <div className="space-y-4 text-xs">
              <div className="flex justify-between items-start p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200/80 dark:border-zinc-800">
                <div>
                  <span className="text-[10px] font-mono text-slate-400 uppercase">ISSUER</span>
                  <p className="font-bold text-slate-900 dark:text-white text-xs mt-0.5">SynaptiFi Technologies Inc.</p>
                  <p className="text-[11px] text-slate-500">Autonomous Finance Operations</p>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-mono text-slate-400 uppercase">RECEIPT NO</span>
                  <p className="font-mono font-bold text-indigo-600 dark:text-indigo-400 text-xs mt-0.5">
                    INV-SYN-{selectedReceipt.id.toString().padStart(5, '0')}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {new Date(selectedReceipt.created_at).toLocaleDateString()}
                  </p>
                </div>
              </div>

              {/* Billed To */}
              <div className="grid grid-cols-2 gap-3 p-3 rounded-xl border border-slate-100 dark:border-zinc-800">
                <div>
                  <span className="text-[10px] font-mono text-slate-400">BILLED TO</span>
                  <p className="font-semibold text-slate-800 dark:text-zinc-200 mt-0.5">
                    {status?.full_name || 'Chief Financial Officer'}
                  </p>
                  <p className="text-[11px] text-slate-500">{status?.email}</p>
                </div>
                <div>
                  <span className="text-[10px] font-mono text-slate-400">PAYMENT METHOD</span>
                  <p className="font-semibold text-slate-800 dark:text-zinc-200 mt-0.5">
                    {selectedReceipt.payment_method}
                  </p>
                  <p className="text-[10px] font-mono text-slate-500 truncate max-w-[150px]">
                    {selectedReceipt.payment_reference}
                  </p>
                </div>
              </div>

              {/* Itemized Table */}
              <div className="rounded-xl border border-slate-200 dark:border-zinc-800 overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-zinc-800/60 border-b border-slate-200 dark:border-zinc-800 text-[10px] font-mono uppercase text-slate-500">
                    <tr>
                      <th className="py-2 px-3">Description</th>
                      <th className="py-2 px-3 text-right">Quota</th>
                      <th className="py-2 px-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/60">
                    <tr>
                      <td className="py-2.5 px-3">
                        <p className="font-bold text-slate-800 dark:text-zinc-200">
                          SynaptiFi {selectedReceipt.plan_name} Plan
                        </p>
                        <p className="text-[10px] text-slate-400">
                          Period: {new Date(selectedReceipt.billing_cycle_start).toLocaleDateString()} - {new Date(selectedReceipt.billing_cycle_end).toLocaleDateString()}
                        </p>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-600 dark:text-zinc-300">
                        {selectedReceipt.invoices_limit} Invoices
                      </td>
                      <td className="py-2.5 px-3 text-right font-extrabold text-slate-900 dark:text-white">
                        ${selectedReceipt.amount_usd.toFixed(2)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Totals */}
              <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-zinc-800">
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Subtotal:</span>
                  <span className="font-mono">${selectedReceipt.amount_usd.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Tax / GST (0% Reverse Charge):</span>
                  <span className="font-mono">$0.00</span>
                </div>
                <div className="flex justify-between text-sm font-extrabold text-slate-900 dark:text-white pt-1 border-t border-slate-200 dark:border-zinc-800">
                  <span>Total Paid:</span>
                  <span className="text-indigo-600 dark:text-indigo-400 font-mono">
                    ${selectedReceipt.amount_usd.toFixed(2)} USD
                    {selectedReceipt.amount_inr > 0 && ` (₹${selectedReceipt.amount_inr.toLocaleString()})`}
                  </span>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-zinc-800">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  window.print()
                }}
                className="text-xs h-8 gap-1.5"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Print / Save PDF</span>
              </Button>
              <Button
                size="sm"
                onClick={() => setSelectedReceipt(null)}
                className="text-xs h-8 bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                Close
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Feature Comparison Matrix */}
      <div className="mt-12 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/40 p-6 overflow-x-auto">
        <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">
          Detailed Feature Comparison
        </h3>
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-zinc-800 text-slate-500 dark:text-zinc-400">
              <th className="py-3 px-4 font-semibold">Capability</th>
              <th className="py-3 px-4 font-semibold text-center">3-Day Free Trial</th>
              <th className="py-3 px-4 font-semibold text-center">Starter ($15)</th>
              <th className="py-3 px-4 font-semibold text-center text-indigo-600 dark:text-indigo-400 font-bold">Pro ($49)</th>
              <th className="py-3 px-4 font-semibold text-center">Enterprise ($199)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/60">
            <tr>
              <td className="py-3 px-4 font-medium text-slate-800 dark:text-zinc-200">Invoice Limit</td>
              <td className="py-3 px-4 text-center">50 (Total)</td>
              <td className="py-3 px-4 text-center">100 / mo</td>
              <td className="py-3 px-4 text-center font-bold text-indigo-500">500 / mo</td>
              <td className="py-3 px-4 text-center">5,000 / mo</td>
            </tr>
            <tr>
              <td className="py-3 px-4 font-medium text-slate-800 dark:text-zinc-200">Autonomous AI Reconciliation</td>
              <td className="py-3 px-4 text-center"><Check className="h-4 w-4 text-emerald-500 mx-auto" /></td>
              <td className="py-3 px-4 text-center"><Check className="h-4 w-4 text-emerald-500 mx-auto" /></td>
              <td className="py-3 px-4 text-center"><Check className="h-4 w-4 text-emerald-500 mx-auto" /></td>
              <td className="py-3 px-4 text-center"><Check className="h-4 w-4 text-emerald-500 mx-auto" /></td>
            </tr>
            <tr>
              <td className="py-3 px-4 font-medium text-slate-800 dark:text-zinc-200">AI Duplicate Match Detection</td>
              <td className="py-3 px-4 text-center"><XCircle className="h-4 w-4 text-slate-300 dark:text-zinc-600 mx-auto" /></td>
              <td className="py-3 px-4 text-center"><XCircle className="h-4 w-4 text-slate-300 dark:text-zinc-600 mx-auto" /></td>
              <td className="py-3 px-4 text-center"><Check className="h-4 w-4 text-emerald-500 mx-auto" /></td>
              <td className="py-3 px-4 text-center"><Check className="h-4 w-4 text-emerald-500 mx-auto" /></td>
            </tr>
            <tr>
              <td className="py-3 px-4 font-medium text-slate-800 dark:text-zinc-200">AI Split Reconciliation & File Merge</td>
              <td className="py-3 px-4 text-center"><XCircle className="h-4 w-4 text-slate-300 dark:text-zinc-600 mx-auto" /></td>
              <td className="py-3 px-4 text-center"><XCircle className="h-4 w-4 text-slate-300 dark:text-zinc-600 mx-auto" /></td>
              <td className="py-3 px-4 text-center"><Check className="h-4 w-4 text-emerald-500 mx-auto" /></td>
              <td className="py-3 px-4 text-center"><Check className="h-4 w-4 text-emerald-500 mx-auto" /></td>
            </tr>
            <tr>
              <td className="py-3 px-4 font-medium text-slate-800 dark:text-zinc-200">48h Alert Center & Reminders</td>
              <td className="py-3 px-4 text-center"><XCircle className="h-4 w-4 text-slate-300 dark:text-zinc-600 mx-auto" /></td>
              <td className="py-3 px-4 text-center"><Check className="h-4 w-4 text-emerald-500 mx-auto" /></td>
              <td className="py-3 px-4 text-center"><Check className="h-4 w-4 text-emerald-500 mx-auto" /></td>
              <td className="py-3 px-4 text-center"><Check className="h-4 w-4 text-emerald-500 mx-auto" /></td>
            </tr>
            <tr>
              <td className="py-3 px-4 font-medium text-slate-800 dark:text-zinc-200">Automated Vendor Email Service</td>
              <td className="py-3 px-4 text-center"><XCircle className="h-4 w-4 text-slate-300 dark:text-zinc-600 mx-auto" /></td>
              <td className="py-3 px-4 text-center"><Check className="h-4 w-4 text-emerald-500 mx-auto" /></td>
              <td className="py-3 px-4 text-center"><Check className="h-4 w-4 text-emerald-500 mx-auto" /></td>
              <td className="py-3 px-4 text-center"><Check className="h-4 w-4 text-emerald-500 mx-auto" /></td>
            </tr>
            <tr>
              <td className="py-3 px-4 font-medium text-slate-800 dark:text-zinc-200">Continuous Auto-Ingestion</td>
              <td className="py-3 px-4 text-center"><XCircle className="h-4 w-4 text-slate-300 dark:text-zinc-600 mx-auto" /></td>
              <td className="py-3 px-4 text-center"><XCircle className="h-4 w-4 text-slate-300 dark:text-zinc-600 mx-auto" /></td>
              <td className="py-3 px-4 text-center"><XCircle className="h-4 w-4 text-slate-300 dark:text-zinc-600 mx-auto" /></td>
              <td className="py-3 px-4 text-center"><Check className="h-4 w-4 text-emerald-500 mx-auto" /></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  )
}
