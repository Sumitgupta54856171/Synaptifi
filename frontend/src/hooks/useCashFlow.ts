import { useQuery, useMutation } from '@tanstack/react-query'
import {
  fetchCashFlowAnalytics,
  explainCashFlow,
  type FetchCashFlowOptions,
} from '../services/cashFlowApi'
import type {
  CashFlowAnalyticsResponse,
  CashFlowExplainRequest,
  CashFlowExplainResponse,
} from '../types'
import { toast } from '@/components/ui/sonner'

export const CASH_FLOW_QUERY_KEYS = {
  all: ['cashflow'] as const,
  analytics: (options: FetchCashFlowOptions) => ['cashflow', 'analytics', options] as const,
}

export function useCashFlowAnalytics(options: FetchCashFlowOptions) {
  return useQuery<CashFlowAnalyticsResponse>({
    queryKey: CASH_FLOW_QUERY_KEYS.analytics(options),
    queryFn: async () => {
      const res = await fetchCashFlowAnalytics(options)
      if (res?.company_id && typeof window !== 'undefined') {
        const stored = localStorage.getItem('synaptifi_active_company_id')
        if (stored !== String(res.company_id)) {
          localStorage.setItem('synaptifi_active_company_id', String(res.company_id))
        }
      }
      return res
    },
    staleTime: 1000 * 60,
  })
}

export function useExplainCashFlowMutation() {
  return useMutation<CashFlowExplainResponse, Error, CashFlowExplainRequest>({
    mutationFn: (req) => explainCashFlow(req),
    onError: (err) => {
      toast.error('AI CFO Error', {
        description: err.message || 'Failed to generate AI CFO explanation',
      })
    },
  })
}
