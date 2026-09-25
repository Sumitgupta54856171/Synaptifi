import { useState } from 'react'
import { RefreshCw } from 'lucide-react'
import type { SubscriptionHistoryItem } from '../types'
import {
  useBillingStatus,
  useSubscriptionHistory,
  useStartTrial,
  useSubscribePlan,
  useStripeCheckout,
  useStripePortal,
  useSimulateWebhook,
} from '../hooks/useBilling'
import {
  BillingHeader,
  CurrentPlanCard,
  TrialBanner,
  PlanTiersGrid,
  BillingHistoryTable,
  ReceiptModal,
  FeatureComparisonMatrix,
} from '../components/billing'

export function BillingPage() {
  // TanStack Query for billing data
  const {
    data: status,
    isLoading: statusLoading,
    isFetching: statusFetching,
    refetch: refetchStatus,
  } = useBillingStatus()

  const {
    data: historyData,
    isLoading: historyLoading,
    isFetching: historyFetching,
    refetch: refetchHistory,
  } = useSubscriptionHistory()

  // Mutations
  const startTrialMutation = useStartTrial()
  const subscribeMutation = useSubscribePlan()
  const stripeCheckoutMutation = useStripeCheckout()
  const stripePortalMutation = useStripePortal()
  const simulateMutation = useSimulateWebhook()

  // Receipt Modal State
  const [selectedReceipt, setSelectedReceipt] = useState<SubscriptionHistoryItem | null>(null)
  const [subscribingTier, setSubscribingTier] = useState<string | null>(null)

  const history = historyData?.items || []

  const handleRefresh = async () => {
    await Promise.all([refetchStatus(), refetchHistory()])
  }

  const handleSubscribe = async (planId: string) => {
    try {
      setSubscribingTier(planId)
      await subscribeMutation.mutateAsync(planId)
    } finally {
      setSubscribingTier(null)
    }
  }

  if (statusLoading && !status) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[500px] space-y-4">
        <RefreshCw className="h-8 w-8 text-indigo-500 animate-spin" />
        <p className="text-sm text-slate-500 dark:text-zinc-400 font-medium">
          Loading subscription plans &amp; Razorpay portal...
        </p>
      </div>
    )
  }

  const currentPlan = status?.current_plan_id || 'trial'
  const isTrial = status?.is_trial ?? true

  return (
    <div className="workspace-page space-y-6 pb-12">
      {/* 1. Header Banner */}
      <BillingHeader
        isTrial={isTrial}
        portalLoading={stripePortalMutation.isPending}
        isRefreshing={statusFetching || historyFetching}
        onOpenPortal={() => stripePortalMutation.mutate()}
        onRefresh={handleRefresh}
        onResetTrial={() => startTrialMutation.mutate()}
      />

      {/* 2. Active Quota & Plan Overview Card */}
      {status && (
        <CurrentPlanCard
          status={status}
          simulating={simulateMutation.isPending}
          onSimulateWebhook={(planId) => simulateMutation.mutate(planId)}
        />
      )}

      {/* 3. 3-Day Free Trial Special Banner */}
      <TrialBanner
        currentPlan={currentPlan}
        onUpgradePro={() => handleSubscribe('pro')}
      />

      {/* 4. 4-Tier Subscription Pricing Grid */}
      <PlanTiersGrid
        currentPlan={currentPlan}
        subscribingPlan={subscribingTier}
        stripeLoading={stripeCheckoutMutation.isPending}
        portalLoading={stripePortalMutation.isPending}
        onSubscribe={handleSubscribe}
        onStripeSubscribe={() => stripeCheckoutMutation.mutate('business')}
        onOpenStripePortal={() => stripePortalMutation.mutate()}
      />

      {/* 5. Subscription & Billing Cycle History Table */}
      <BillingHistoryTable
        history={history}
        loading={historyLoading}
        currentPlanName={status?.plan_name || 'Free Trial'}
        onSelectReceipt={(item) => setSelectedReceipt(item)}
        onRefresh={handleRefresh}
      />

      {/* 6. Detailed Feature Comparison Matrix */}
      <FeatureComparisonMatrix />

      {/* 7. Tax Invoice & Payment Receipt Modal */}
      <ReceiptModal
        receipt={selectedReceipt}
        status={status || null}
        onClose={() => setSelectedReceipt(null)}
      />
    </div>
  )
}
