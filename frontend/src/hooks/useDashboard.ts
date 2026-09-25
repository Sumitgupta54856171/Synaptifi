import { useQuery } from '@tanstack/react-query'
import {
  fetchStats,
  fetchExceptions,
  fetchInvoices,
  fetchEmailStatus,
} from '../services/api'
import type { DashboardStats, Invoice, EmailConfigStatus } from '../types'

export function useDashboardStatsQuery() {
  return useQuery<DashboardStats>({
    queryKey: ['dashboardStats'],
    queryFn: () => fetchStats(),
    staleTime: 1000 * 30,
  })
}

export function useDashboardInvoicesQuery() {
  return useQuery<Invoice[]>({
    queryKey: ['dashboardInvoices'],
    queryFn: () => fetchInvoices(undefined, 5000),
    staleTime: 1000 * 30,
  })
}

export function useDashboardExceptionsQuery() {
  return useQuery<Invoice[]>({
    queryKey: ['dashboardExceptions'],
    queryFn: () => fetchExceptions(),
    staleTime: 1000 * 30,
  })
}

export function useDashboardEmailConfigQuery() {
  return useQuery<EmailConfigStatus | null>({
    queryKey: ['dashboardEmailConfig'],
    queryFn: async () => {
      try {
        return await fetchEmailStatus()
      } catch {
        return null
      }
    },
    staleTime: 1000 * 60 * 5,
  })
}
