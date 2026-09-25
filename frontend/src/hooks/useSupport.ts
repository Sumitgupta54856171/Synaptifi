import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  fetchSupportTickets,
  createSupportTicket,
  sendSupportChat,
} from '../services/api'
import type { SupportTicketListResponse, SupportTicketItem, SupportChatResponse } from '../types'
import { toast } from 'sonner'

export function useSupportTicketsQuery() {
  return useQuery<SupportTicketListResponse>({
    queryKey: ['supportTickets'],
    queryFn: () => fetchSupportTickets(),
    staleTime: 1000 * 30,
  })
}

export function useCreateSupportTicketMutation() {
  const queryClient = useQueryClient()
  return useMutation<SupportTicketItem, Error, FormData>({
    mutationFn: (formData: FormData) => createSupportTicket(formData),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['supportTickets'] })
      toast.success('Ticket Submitted Successfully', {
        description: `Ticket ${created.ticket_number} logged with expected answer within ${created.expected_sla_hours} hours.`,
      })
    },
    onError: (err: any) => {
      toast.error('Submission Failed', {
        description: err?.message || 'Failed to submit ticket',
      })
    },
  })
}

export function useSendSupportChatMutation() {
  return useMutation<SupportChatResponse, Error, string>({
    mutationFn: (query: string) => sendSupportChat(query),
  })
}
