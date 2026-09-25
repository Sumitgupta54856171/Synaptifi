import { useQuery } from '@tanstack/react-query'
import { fetchAuditHistory, fetchInvoices } from '../services/api'
import type { Invoice } from '../types'

export const HISTORY_QUERY_KEYS = {
  audit: ['history', 'audit'] as const,
}

export function useAuditHistory() {
  return useQuery<Invoice[]>({
    queryKey: HISTORY_QUERY_KEYS.audit,
    queryFn: async () => {
      try {
        const records = await fetchAuditHistory()
        if (Array.isArray(records)) {
          return records.sort((a, b) => b.id - a.id)
        }
      } catch (e) {
        console.warn('Dedicated /api/history endpoint fallback to /api/invoices', e)
      }

      // Resilient fallback using Promise.allSettled
      const [paidResult, rejectedResult] = await Promise.allSettled([
        fetchInvoices('paid', 5000),
        fetchInvoices('rejected', 5000),
      ])
      const paidInvoices = paidResult.status === 'fulfilled' ? paidResult.value : []
      const rejectedInvoices = rejectedResult.status === 'fulfilled' ? rejectedResult.value : []
      return [...paidInvoices, ...rejectedInvoices].sort((a, b) => b.id - a.id)
    },
    staleTime: 1000 * 30,
  })
}
