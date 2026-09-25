import { useQuery } from '@tanstack/react-query'
import { fetchAuditLogs, fetchCompanies } from '../services/api'
import type { AuditLogListResponse, CompanyListResponse } from '../types'

export const AUDIT_LOGS_QUERY_KEYS = {
  all: ['auditLogs'] as const,
  list: (params?: { resource_type?: string; company_id?: number }) =>
    ['auditLogs', 'list', params] as const,
  companies: ['auditLogs', 'companies'] as const,
}

export function useAuditLogs(params?: { resource_type?: string; company_id?: number }) {
  return useQuery<AuditLogListResponse>({
    queryKey: AUDIT_LOGS_QUERY_KEYS.list(params),
    queryFn: () => fetchAuditLogs(params),
    staleTime: 1000 * 30,
  })
}

export function useAuditCompanies() {
  return useQuery<CompanyListResponse>({
    queryKey: AUDIT_LOGS_QUERY_KEYS.companies,
    queryFn: () => fetchCompanies(),
    staleTime: 1000 * 60 * 5,
  })
}
