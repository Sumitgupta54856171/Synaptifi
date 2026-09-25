import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  fetchCompanies,
  createCompany,
  updateCompany,
  deleteCompany,
} from '../services/api'
import type { Company, CompanyListResponse } from '../types'
import { toast } from 'sonner'

export const COMPANIES_QUERY_KEYS = {
  all: ['companies'] as const,
  list: ['companies', 'list'] as const,
}

export function useCompanies() {
  return useQuery<CompanyListResponse>({
    queryKey: COMPANIES_QUERY_KEYS.list,
    queryFn: () => fetchCompanies(),
    staleTime: 1000 * 60,
  })
}

export function useCreateCompanyMutation() {
  const queryClient = useQueryClient()
  return useMutation<Company, Error, Parameters<typeof createCompany>[0]>({
    mutationFn: (data) => createCompany(data),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: COMPANIES_QUERY_KEYS.all })
      toast.success('Legal Entity Created', {
        description: `${created.name} registered under organization successfully.`,
      })
    },
    onError: (err) => {
      toast.error(err.message || 'Failed to create legal entity')
    },
  })
}

export function useUpdateCompanyMutation() {
  const queryClient = useQueryClient()
  return useMutation<Company, Error, { id: number; data: Parameters<typeof updateCompany>[1] }>({
    mutationFn: ({ id, data }) => updateCompany(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: COMPANIES_QUERY_KEYS.all })
      toast.success('Company updated successfully')
    },
    onError: (err) => {
      toast.error(err.message || 'Failed to update company')
    },
  })
}

export function useDeleteCompanyMutation() {
  const queryClient = useQueryClient()
  return useMutation<any, Error, number>({
    mutationFn: (id) => deleteCompany(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: COMPANIES_QUERY_KEYS.all })
      toast.success('Entity removed successfully')
    },
    onError: (err) => {
      toast.error(err.message || 'Failed to remove entity')
    },
  })
}
