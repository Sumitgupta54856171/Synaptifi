import { useState, useEffect, useMemo } from 'react'
import { useAuth } from '../context/AuthContext'
import {
  useReminders,
  useCreateReminderMutation,
  useUpdateReminderMutation,
  useDeleteReminderMutation,
  useSendReminderNowMutation,
} from '../hooks/useReminders'
import {
  RemindersHeader,
  ReminderStatsCards,
  ReminderFilterBar,
  RemindersTable,
  CreateReminderModal,
} from '../components/reminders'
import type { ReminderItem, ReminderCreatePayload } from '../types'
import { toast } from '@/components/ui/sonner'

export function RemindersPage() {
  const { user } = useAuth()
  const { data: reminders = [], isLoading, refetch } = useReminders()
  const createMutation = useCreateReminderMutation()
  const updateMutation = useUpdateReminderMutation()
  const deleteMutation = useDeleteReminderMutation()
  const sendNowMutation = useSendReminderNowMutation()

  const [searchTerm, setSearchTerm] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')

  // Create reminder modal state
  const [createModalOpen, setCreateModalOpen] = useState(false)

  // Form states
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<'payment_due' | 'invoice_generation' | 'audit' | 'custom'>('payment_due')
  const [vendorName, setVendorName] = useState('')
  const [invoiceId, setInvoiceId] = useState('')
  const [amount, setAmount] = useState('')
  const [remindDate, setRemindDate] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() + 2)
    return d.toISOString().slice(0, 10)
  })
  const [frequency, setFrequency] = useState('once')
  const [userEmail, setUserEmail] = useState('')
  const [notes, setNotes] = useState('')

  // Action states
  const [sendingId, setSendingId] = useState<number | null>(null)
  const [deletingId, setDeletingId] = useState<number | null>(null)

  useEffect(() => {
    if (user?.email && !userEmail) {
      setUserEmail(user.email)
    }
  }, [user, userEmail])

  // Filtered list
  const filteredReminders = useMemo(() => {
    return reminders.filter((rem) => {
      const matchesSearch =
        rem.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (rem.vendor_name && rem.vendor_name.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (rem.notes && rem.notes.toLowerCase().includes(searchTerm.toLowerCase()))

      if (!matchesSearch) return false

      if (categoryFilter !== 'all' && rem.category !== categoryFilter) return false
      if (statusFilter !== 'all' && rem.status !== statusFilter) return false

      return true
    })
  }, [reminders, searchTerm, categoryFilter, statusFilter])

  // KPI calculations
  const stats = useMemo(() => {
    const total = reminders.length
    const active = reminders.filter((r) => r.status === 'active').length
    const paymentDue = reminders.filter((r) => r.category === 'payment_due' && r.status === 'active').length
    const invoiceGen = reminders.filter((r) => r.category === 'invoice_generation' && r.status === 'active').length
    const completed = reminders.filter((r) => r.status === 'completed').length
    return { total, active, paymentDue, invoiceGen, completed }
  }, [reminders])

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) {
      toast.error('Validation Error', { description: 'Please enter a reminder title.' })
      return
    }
    if (!remindDate) {
      toast.error('Validation Error', { description: 'Please select a reminder date.' })
      return
    }

    try {
      const payload: ReminderCreatePayload = {
        title: title.trim(),
        category,
        vendor_name: vendorName.trim() || undefined,
        invoice_id: invoiceId ? parseInt(invoiceId, 10) : undefined,
        amount: amount ? parseFloat(amount) : undefined,
        remind_date: remindDate,
        frequency,
        user_email: userEmail.trim() || user?.email || 'finance@company.com',
        notes: notes.trim() || undefined,
      }

      await createMutation.mutateAsync(payload)

      // Reset form
      setTitle('')
      setVendorName('')
      setInvoiceId('')
      setAmount('')
      setNotes('')
      setCategory('payment_due')
      setCreateModalOpen(false)
    } catch {}
  }

  const handleSendNow = async (rem: ReminderItem) => {
    setSendingId(rem.id)
    try {
      await sendNowMutation.mutateAsync({ id: rem.id, userEmail: user?.email })
    } finally {
      setSendingId(null)
    }
  }

  const handleToggleComplete = async (rem: ReminderItem) => {
    const nextStatus = rem.status === 'completed' ? 'active' : 'completed'
    await updateMutation.mutateAsync({ id: rem.id, payload: { status: nextStatus } })
  }

  const handleSnooze48h = async (rem: ReminderItem) => {
    const current = new Date(rem.remind_date)
    current.setDate(current.getDate() + 2)
    const nextDate = current.toISOString().slice(0, 10)
    await updateMutation.mutateAsync({ id: rem.id, payload: { remind_date: nextDate, status: 'snoozed' } })
  }

  const handleDelete = async (rem: ReminderItem) => {
    if (!window.confirm(`Delete reminder "${rem.title}"?`)) return
    setDeletingId(rem.id)
    try {
      await deleteMutation.mutateAsync(rem.id)
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <RemindersHeader
        loading={isLoading}
        onRefresh={() => refetch()}
        onOpenCreate={() => setCreateModalOpen(true)}
      />

      {/* KPI Cards */}
      <ReminderStatsCards stats={stats} />

      {/* Filter & Search Bar */}
      <ReminderFilterBar
        searchTerm={searchTerm}
        categoryFilter={categoryFilter}
        statusFilter={statusFilter}
        totalCount={reminders.length}
        completedCount={stats.completed}
        onSearchChange={setSearchTerm}
        onCategoryFilterChange={setCategoryFilter}
        onStatusFilterChange={setStatusFilter}
      />

      {/* Reminders Table */}
      <RemindersTable
        reminders={filteredReminders}
        loading={isLoading}
        sendingId={sendingId}
        deletingId={deletingId}
        onOpenCreate={() => setCreateModalOpen(true)}
        onSendNow={handleSendNow}
        onToggleComplete={handleToggleComplete}
        onSnooze48h={handleSnooze48h}
        onDelete={handleDelete}
      />

      {/* Add Reminder Modal */}
      <CreateReminderModal
        open={createModalOpen}
        creating={createMutation.isPending}
        title={title}
        category={category}
        vendorName={vendorName}
        invoiceId={invoiceId}
        amount={amount}
        remindDate={remindDate}
        frequency={frequency}
        userEmail={userEmail}
        notes={notes}
        onTitleChange={setTitle}
        onCategoryChange={setCategory}
        onVendorNameChange={setVendorName}
        onInvoiceIdChange={setInvoiceId}
        onAmountChange={setAmount}
        onRemindDateChange={setRemindDate}
        onFrequencyChange={setFrequency}
        onUserEmailChange={setUserEmail}
        onNotesChange={setNotes}
        onClose={() => setCreateModalOpen(false)}
        onSubmit={handleCreateSubmit}
      />
    </div>
  )
}
