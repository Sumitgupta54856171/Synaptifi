import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  fetchReminders,
  createReminder,
  updateReminder,
  deleteReminder,
  sendReminderNow,
} from '../services/api'
import type { ReminderCreatePayload } from '../types'
import { toast } from '@/components/ui/sonner'

export const REMINDERS_QUERY_KEYS = {
  all: ['reminders'] as const,
  list: (userEmail?: string, category?: string, status?: string) =>
    ['reminders', 'list', userEmail, category, status] as const,
}

export function useReminders(userEmail?: string, category?: string, status?: string) {
  return useQuery({
    queryKey: REMINDERS_QUERY_KEYS.list(userEmail, category, status),
    queryFn: () => fetchReminders(userEmail, category, status),
    staleTime: 1000 * 30,
  })
}

export function useCreateReminderMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createReminder,
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: REMINDERS_QUERY_KEYS.all })
      toast.success('Reminder Created', {
        description: `Scheduled "${created.title}" to notify ${created.user_email} on ${created.remind_date}.`,
      })
    },
    onError: (err: any) => {
      toast.error('Creation Failed', { description: err.message || 'Failed to create reminder' })
    },
  })
}

export function useUpdateReminderMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, payload }: { id: number; payload: Partial<ReminderCreatePayload> & { status?: string } }) => {
      return updateReminder(id, payload)
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: REMINDERS_QUERY_KEYS.all })
      if (vars.payload.status === 'completed') {
        toast.success('Marked Completed')
      } else if (vars.payload.status === 'snoozed') {
        toast.success('Snoozed for 48 Hours')
      }
    },
    onError: (err: any) => {
      toast.error('Update Failed', { description: err.message || 'Failed to update reminder' })
    },
  })
}

export function useDeleteReminderMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: deleteReminder,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: REMINDERS_QUERY_KEYS.all })
      toast.success('Reminder Deleted')
    },
    onError: (err: any) => {
      toast.error('Deletion Failed', { description: err.message || 'Failed to delete reminder' })
    },
  })
}

export function useSendReminderNowMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, userEmail }: { id: number; userEmail?: string }) => {
      return sendReminderNow(id, userEmail)
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: REMINDERS_QUERY_KEYS.all })
      toast.success('Reminder Email Dispatched', {
        description: `Delivered notification to ${res.recipient_email}.`,
      })
    },
    onError: (err: any) => {
      toast.error('Delivery Error', { description: err.message || 'Failed to dispatch email' })
    },
  })
}
