import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  fetchBillingStatus,
  fetchSubscriptionHistory,
  startFreeTrial,
  subscribeToPlan,
  simulateWebhook,
  createStripeCheckoutSession,
  createStripePortalSession,
} from '../services/api'
import { toast } from 'sonner'

export const BILLING_QUERY_KEYS = {
  status: ['billing', 'status'] as const,
  history: ['billing', 'history'] as const,
}

export function useBillingStatus() {
  return useQuery({
    queryKey: BILLING_QUERY_KEYS.status,
    queryFn: fetchBillingStatus,
    staleTime: 1000 * 30, // 30 seconds
  })
}

export function useSubscriptionHistory() {
  return useQuery({
    queryKey: BILLING_QUERY_KEYS.history,
    queryFn: fetchSubscriptionHistory,
    staleTime: 1000 * 30,
  })
}

export function useStartTrial() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: startFreeTrial,
    onSuccess: (data) => {
      queryClient.setQueryData(BILLING_QUERY_KEYS.status, data)
      queryClient.invalidateQueries({ queryKey: BILLING_QUERY_KEYS.history })
      toast.success('3-Day Free Trial Activated!', {
        description: 'You have 50 free invoices for autonomous AI reconciliation.',
      })
    },
    onError: (err: any) => {
      toast.error('Could not start trial: ' + (err.message || err))
    },
  })
}

export function useSubscribePlan() {
  return useMutation({
    mutationFn: async (planId: string) => {
      toast.info(`Generating secure Razorpay subscription for ${planId.toUpperCase()}...`)
      return subscribeToPlan(planId)
    },
    onSuccess: (res) => {
      toast.success(`Razorpay checkout generated: ${res.payment_link_id}`, {
        description: 'Opening checkout portal...',
      })
      if (res.payment_url) {
        window.open(res.payment_url, '_blank', 'noopener,noreferrer')
      }
    },
    onError: (err: any) => {
      toast.error(err.message || 'Subscription failed to initialize')
    },
  })
}

export function useStripeCheckout() {
  return useMutation({
    mutationFn: async (planId: string = 'business') => {
      toast.info('Initializing secure Stripe Checkout session ($300/mo)...')
      return createStripeCheckoutSession({ plan_id: planId })
    },
    onSuccess: (res) => {
      if (res.checkout_url) {
        window.location.href = res.checkout_url
      } else {
        toast.error('No checkout URL returned from Stripe')
      }
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to initialize Stripe checkout')
    },
  })
}

export function useStripePortal() {
  return useMutation({
    mutationFn: async () => {
      toast.info('Opening Stripe Customer Portal...')
      return createStripePortalSession()
    },
    onSuccess: (res) => {
      if (res.portal_url) {
        window.location.href = res.portal_url
      } else {
        toast.error('No portal URL returned')
      }
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to open customer portal')
    },
  })
}

export function useSimulateWebhook() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (planId: string) => {
      return simulateWebhook('subscription.charged', planId)
    },
    onSuccess: (_, planId) => {
      toast.success(`Razorpay webhook simulated for ${planId.toUpperCase()}!`, {
        description: 'Plan upgraded and monthly usage quota reset.',
      })
      queryClient.invalidateQueries({ queryKey: BILLING_QUERY_KEYS.status })
      queryClient.invalidateQueries({ queryKey: BILLING_QUERY_KEYS.history })
    },
    onError: (err: any) => {
      toast.error('Simulation failed: ' + (err.message || err))
    },
  })
}
