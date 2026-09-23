import { useEffect, useState, useCallback, useMemo } from 'react'
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card'
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { toast } from '@/components/ui/sonner'
import {
  Bell,
  Calendar,
  PlusCircle,
  Send,
  CheckCircle2,
  Trash2,
  RefreshCw,
  Search,
  Loader2,
  DollarSign,
  FileText,
  AlertCircle,
  HelpCircle,
  RotateCcw,
} from 'lucide-react'
import {
  fetchReminders,
  createReminder,
  updateReminder,
  deleteReminder,
  sendReminderNow,
} from '../services/api'
import type { ReminderItem, ReminderCreatePayload } from '../types'
import { useAuth } from '../context/AuthContext'

export function RemindersPage() {
  const { user } = useAuth()
  const [reminders, setReminders] = useState<ReminderItem[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')

  // Create reminder modal state
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [creating, setCreating] = useState(false)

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

  const loadReminders = useCallback(async () => {
    setLoading(true)
    try {
      const data = await fetchReminders()
      setReminders(data)
    } catch (err: unknown) {
      console.error('Failed to load reminders:', err)
      const msg = err instanceof Error ? err.message : 'Could not fetch reminders'
      toast.error('Sync Error', { description: msg })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadReminders()
  }, [loadReminders])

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

  // Handle create submit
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

    setCreating(true)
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

      const created = await createReminder(payload)
      toast.success('Reminder Created', {
        description: `Scheduled "${created.title}" to notify ${created.user_email} on ${created.remind_date}.`,
      })

      // Reset form
      setTitle('')
      setVendorName('')
      setInvoiceId('')
      setAmount('')
      setNotes('')
      setCategory('payment_due')
      setCreateModalOpen(false)

      await loadReminders()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to create reminder'
      toast.error('Creation Failed', { description: msg })
    } finally {
      setCreating(false)
    }
  }

  // Handle immediate email dispatch
  const handleSendNow = async (rem: ReminderItem) => {
    setSendingId(rem.id)
    try {
      const res = await sendReminderNow(rem.id, user?.email)
      toast.success('Reminder Email Dispatched', {
        description: `Delivered notification for "${rem.title}" to ${res.recipient_email}.`,
      })
      await loadReminders()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to dispatch email'
      toast.error('Delivery Error', { description: msg })
    } finally {
      setSendingId(null)
    }
  }

  // Handle mark completed
  const handleToggleComplete = async (rem: ReminderItem) => {
    const nextStatus = rem.status === 'completed' ? 'active' : 'completed'
    try {
      await updateReminder(rem.id, { status: nextStatus })
      toast.success(nextStatus === 'completed' ? 'Marked Completed' : 'Reopened Reminder', {
        description: `"${rem.title}" is now ${nextStatus}.`,
      })
      await loadReminders()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update reminder'
      toast.error('Update Failed', { description: msg })
    }
  }

  // Handle snooze 48h
  const handleSnooze48h = async (rem: ReminderItem) => {
    try {
      const current = new Date(rem.remind_date)
      current.setDate(current.getDate() + 2)
      const nextDate = current.toISOString().slice(0, 10)

      await updateReminder(rem.id, { remind_date: nextDate, status: 'snoozed' })
      toast.success('Snoozed for 48 Hours', {
        description: `"${rem.title}" rescheduled to ${nextDate}.`,
      })
      await loadReminders()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to snooze'
      toast.error('Snooze Failed', { description: msg })
    }
  }

  // Handle delete
  const handleDelete = async (rem: ReminderItem) => {
    if (!window.confirm(`Delete reminder "${rem.title}"?`)) return
    setDeletingId(rem.id)
    try {
      await deleteReminder(rem.id)
      toast.success('Reminder Deleted', {
        description: `"${rem.title}" has been removed.`,
      })
      await loadReminders()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to delete reminder'
      toast.error('Deletion Failed', { description: msg })
    } finally {
      setDeletingId(null)
    }
  }

  const renderCategoryBadge = (cat: string) => {
    switch (cat) {
      case 'payment_due':
        return (
          <Badge className="bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20 text-[11px]">
            Payment Due
          </Badge>
        )
      case 'invoice_generation':
        return (
          <Badge className="bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border-indigo-500/20 text-[11px]">
            Invoice Generation
          </Badge>
        )
      case 'audit':
        return (
          <Badge className="bg-purple-500/10 text-purple-700 dark:text-purple-400 border-purple-500/20 text-[11px]">
            Audit Review
          </Badge>
        )
      default:
        return (
          <Badge variant="outline" className="text-[11px]">
            Custom
          </Badge>
        )
    }
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
              <Bell className="h-6 w-6" />
            </span>
            Payment &amp; Invoice Reminders
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Schedule automatic email alerts for vendor payment due dates, missing invoice requests, and finance audit tasks.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={loadReminders}
            disabled={loading}
            className="cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>

          <Button
            size="sm"
            onClick={() => setCreateModalOpen(true)}
            className="bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs cursor-pointer"
          >
            <PlusCircle className="h-4 w-4 mr-2" />
            Add Reminder
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-border shadow-xs">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase font-medium flex items-center justify-between">
              Active Reminders
              <Bell className="h-4 w-4 text-indigo-600" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold text-foreground">
              {stats.active}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">Pending notification dispatch</p>
          </CardContent>
        </Card>

        <Card className="border-border shadow-xs bg-amber-500/5 dark:bg-amber-500/10 border-amber-500/20">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase font-medium text-amber-700 dark:text-amber-400 flex items-center justify-between">
              Payment Due Alerts
              <DollarSign className="h-4 w-4 text-amber-600" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold text-amber-700 dark:text-amber-400">
              {stats.paymentDue}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-amber-600/80 dark:text-amber-400/80">Disbursement &amp; settlement checks</p>
          </CardContent>
        </Card>

        <Card className="border-border shadow-xs bg-indigo-500/5 dark:bg-indigo-500/10 border-indigo-500/20">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase font-medium text-indigo-700 dark:text-indigo-400 flex items-center justify-between">
              Invoice Generation
              <FileText className="h-4 w-4 text-indigo-600" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold text-indigo-700 dark:text-indigo-400">
              {stats.invoiceGen}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-indigo-600/80 dark:text-indigo-400/80">Pending billing request reminders</p>
          </CardContent>
        </Card>

        <Card className="border-border shadow-xs">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs uppercase font-medium flex items-center justify-between">
              Completed Tasks
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {stats.completed}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">Settled or verified reminders</p>
          </CardContent>
        </Card>
      </div>

      {/* Filter & Search Bar */}
      <Card className="border-border shadow-xs">
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            {/* Search Input */}
            <div className="relative w-full sm:max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by title, vendor, or notes..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 bg-background"
              />
            </div>

            {/* Category Filter Tabs */}
            <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
              <Button
                variant={categoryFilter === 'all' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setCategoryFilter('all')}
                className="cursor-pointer text-xs"
              >
                All ({reminders.length})
              </Button>
              <Button
                variant={categoryFilter === 'payment_due' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setCategoryFilter('payment_due')}
                className="cursor-pointer text-xs"
              >
                Payment Due
              </Button>
              <Button
                variant={categoryFilter === 'invoice_generation' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setCategoryFilter('invoice_generation')}
                className="cursor-pointer text-xs"
              >
                Invoice Gen
              </Button>
              <Button
                variant={statusFilter === 'completed' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setStatusFilter(statusFilter === 'completed' ? 'all' : 'completed')}
                className="cursor-pointer text-xs text-emerald-600 dark:text-emerald-400"
              >
                Completed ({stats.completed})
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Reminders Table */}
      <Card className="border-border shadow-xs">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base font-semibold">Scheduled Email Reminders</CardTitle>
              <CardDescription className="text-xs">
                Email dispatches are sent autonomously to the registered user address.
              </CardDescription>
            </div>
            {filteredReminders.length > 0 && (
              <Badge variant="outline" className="font-mono text-xs">
                {filteredReminders.length} items
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="py-16 text-center text-muted-foreground flex flex-col items-center gap-3">
              <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
              <p className="text-sm">Loading scheduled reminders...</p>
            </div>
          ) : filteredReminders.length === 0 ? (
            <div className="py-16 text-center text-muted-foreground flex flex-col items-center gap-3">
              <div className="p-3 bg-muted rounded-full">
                <Bell className="h-8 w-8 text-muted-foreground" />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">No Reminders Found</p>
                <p className="text-xs max-w-sm text-muted-foreground mt-1">
                  Create a reminder to receive automated emails before payments are due or to follow up on pending invoice generation.
                </p>
              </div>
              <Button
                size="sm"
                onClick={() => setCreateModalOpen(true)}
                className="bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer mt-2"
              >
                <PlusCircle className="h-4 w-4 mr-2" />
                Add First Reminder
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead className="font-semibold">Task &amp; Description</TableHead>
                    <TableHead className="font-semibold">Category</TableHead>
                    <TableHead className="font-semibold">Target &amp; Amount</TableHead>
                    <TableHead className="font-semibold">Remind Date</TableHead>
                    <TableHead className="font-semibold">Frequency</TableHead>
                    <TableHead className="font-semibold">Status</TableHead>
                    <TableHead className="font-semibold">Notification Email</TableHead>
                    <TableHead className="text-right font-semibold">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredReminders.map((rem) => {
                    const isCompleted = rem.status === 'completed'
                    return (
                      <TableRow key={rem.id} className={isCompleted ? 'opacity-60 bg-muted/20' : undefined}>
                        <TableCell>
                          <div className="font-medium text-foreground text-sm flex items-center gap-2">
                            {rem.title}
                          </div>
                          {rem.notes && (
                            <div className="text-xs text-muted-foreground line-clamp-1 mt-0.5" title={rem.notes}>
                              {rem.notes}
                            </div>
                          )}
                          {rem.last_sent_at && (
                            <div className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-1 flex items-center gap-1">
                              ✓ Last emailed: {new Date(rem.last_sent_at).toLocaleDateString()}
                            </div>
                          )}
                        </TableCell>
                        <TableCell>{renderCategoryBadge(rem.category)}</TableCell>
                        <TableCell>
                          <div className="text-xs font-medium text-foreground">{rem.vendor_name || '—'}</div>
                          {rem.amount ? (
                            <div className="font-mono text-xs text-muted-foreground font-semibold">
                              ${rem.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </div>
                          ) : null}
                          {rem.invoice_id && (
                            <div className="text-[10px] text-muted-foreground font-mono">
                              #INV-{rem.invoice_id}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-xs font-medium whitespace-nowrap">
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                            {rem.remind_date}
                          </span>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground capitalize">
                          {rem.frequency.replace('_', ' ')}
                        </TableCell>
                        <TableCell>
                          {isCompleted ? (
                            <Badge variant="outline" className="text-emerald-600 border-emerald-500/30 bg-emerald-500/10 text-xs">
                              Completed
                            </Badge>
                          ) : rem.status === 'snoozed' ? (
                            <Badge variant="outline" className="text-amber-600 border-amber-500/30 bg-amber-500/10 text-xs">
                              Snoozed
                            </Badge>
                          ) : (
                            <Badge variant="default" className="bg-indigo-600 text-white text-xs">
                              Active
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-xs font-mono text-muted-foreground">
                          {rem.user_email}
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* Send Email Now Button */}
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleSendNow(rem)}
                              disabled={sendingId === rem.id}
                              className="text-xs h-7 px-2.5 text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 cursor-pointer"
                              title="Send reminder email right now to user inbox"
                            >
                              {sendingId === rem.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                              ) : (
                                <Send className="h-3.5 w-3.5 mr-1" />
                              )}
                              Send Now
                            </Button>

                            {/* Snooze 48h */}
                            {!isCompleted && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleSnooze48h(rem)}
                                className="text-xs h-7 px-2 text-muted-foreground hover:text-foreground cursor-pointer"
                                title="Snooze 48 hours"
                              >
                                <RotateCcw className="h-3.5 w-3.5 mr-1" />
                                +48h
                              </Button>
                            )}

                            {/* Toggle complete */}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleToggleComplete(rem)}
                              className={`text-xs h-7 px-2 cursor-pointer ${
                                isCompleted ? 'text-muted-foreground' : 'text-emerald-600 hover:text-emerald-700'
                              }`}
                              title={isCompleted ? 'Mark as Active' : 'Mark Completed'}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            </Button>

                            {/* Delete */}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDelete(rem)}
                              disabled={deletingId === rem.id}
                              className="text-xs h-7 px-2 text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                              title="Delete reminder"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Reminder Modal */}
      <Dialog open={createModalOpen} onOpenChange={setCreateModalOpen}>
        <DialogContent className="sm:max-w-lg">
          <form onSubmit={handleCreateSubmit}>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Bell className="h-5 w-5 text-indigo-600" />
                Schedule New Email Reminder
              </DialogTitle>
              <DialogDescription>
                Create an autonomous email notification for payment tracking or missing invoice generation.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4 max-h-[70vh] overflow-y-auto pr-1">
              {/* Category Selector */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Reminder Type</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCategory('payment_due')
                      if (!title) setTitle('Payment Due Notice')
                    }}
                    className={`p-2.5 rounded-lg border text-left text-xs font-medium transition-all cursor-pointer ${
                      category === 'payment_due'
                        ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 font-semibold ring-1 ring-indigo-500'
                        : 'border-border bg-card text-muted-foreground hover:border-foreground/30'
                    }`}
                  >
                    <div className="font-semibold text-foreground flex items-center gap-1.5">
                      <DollarSign className="h-3.5 w-3.5 text-indigo-600" />
                      Payment Due
                    </div>
                    <div className="text-[10px] text-muted-foreground mt-0.5">
                      Alert before vendor invoice due date
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setCategory('invoice_generation')
                      if (!title) setTitle('Request Vendor Invoice Generation')
                    }}
                    className={`p-2.5 rounded-lg border text-left text-xs font-medium transition-all cursor-pointer ${
                      category === 'invoice_generation'
                        ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 font-semibold ring-1 ring-indigo-500'
                        : 'border-border bg-card text-muted-foreground hover:border-foreground/30'
                    }`}
                  >
                    <div className="font-semibold text-foreground flex items-center gap-1.5">
                      <FileText className="h-3.5 w-3.5 text-indigo-600" />
                      Invoice Generation
                    </div>
                    <div className="text-[10px] text-muted-foreground mt-0.5">
                      Follow up on missing or ungenerated bill
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setCategory('audit')
                      if (!title) setTitle('Reconciliation Audit Review')
                    }}
                    className={`p-2.5 rounded-lg border text-left text-xs font-medium transition-all cursor-pointer ${
                      category === 'audit'
                        ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 font-semibold ring-1 ring-indigo-500'
                        : 'border-border bg-card text-muted-foreground hover:border-foreground/30'
                    }`}
                  >
                    <div className="font-semibold text-foreground flex items-center gap-1.5">
                      <AlertCircle className="h-3.5 w-3.5 text-indigo-600" />
                      Audit Task
                    </div>
                    <div className="text-[10px] text-muted-foreground mt-0.5">
                      Variance &amp; ledger reconciliation review
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setCategory('custom')
                      if (!title) setTitle('General Finance Reminder')
                    }}
                    className={`p-2.5 rounded-lg border text-left text-xs font-medium transition-all cursor-pointer ${
                      category === 'custom'
                        ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 font-semibold ring-1 ring-indigo-500'
                        : 'border-border bg-card text-muted-foreground hover:border-foreground/30'
                    }`}
                  >
                    <div className="font-semibold text-foreground flex items-center gap-1.5">
                      <HelpCircle className="h-3.5 w-3.5 text-indigo-600" />
                      Custom
                    </div>
                    <div className="text-[10px] text-muted-foreground mt-0.5">
                      General financial reminder
                    </div>
                  </button>
                </div>
              </div>

              {/* Title */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">
                  Reminder Title <span className="text-rose-500">*</span>
                </label>
                <Input
                  placeholder="e.g. Ask TechCorp to generate September tax invoice"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  className="bg-background"
                />
              </div>

              {/* Vendor & Amount */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">Target Vendor (optional)</label>
                  <Input
                    placeholder="e.g. Acme Supplies"
                    value={vendorName}
                    onChange={(e) => setVendorName(e.target.value)}
                    className="bg-background"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">Amount (USD, optional)</label>
                  <Input
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="bg-background"
                  />
                </div>
              </div>

              {/* Date & Frequency */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    Remind Date <span className="text-rose-500">*</span>
                  </label>
                  <Input
                    type="date"
                    value={remindDate}
                    onChange={(e) => setRemindDate(e.target.value)}
                    required
                    className="bg-background"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">Frequency</label>
                  <select
                    value={frequency}
                    onChange={(e) => setFrequency(e.target.value)}
                    className="w-full h-9 px-3 rounded-md border border-input bg-background text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  >
                    <option value="once">Once</option>
                    <option value="every_48h">Every 48 Hours</option>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                  </select>
                </div>
              </div>

              {/* User Email Notification Destination */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">
                  Send Reminder Email To <span className="text-rose-500">*</span>
                </label>
                <Input
                  type="email"
                  placeholder="cfo@company.com"
                  value={userEmail}
                  onChange={(e) => setUserEmail(e.target.value)}
                  required
                  className="bg-background font-mono text-xs"
                />
                <p className="text-[11px] text-muted-foreground">
                  Your email address where the notification alert will be dispatched.
                </p>
              </div>

              {/* Notes */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">
                  Remittance / Internal Notes <span className="text-muted-foreground">(optional)</span>
                </label>
                <Input
                  placeholder="e.g. Ensure PO-9921 is attached when invoice is received"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="bg-background"
                />
              </div>
            </div>

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateModalOpen(false)}
                disabled={creating}
                className="cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={creating}
                className="bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
              >
                {creating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    Saving...
                  </>
                ) : (
                  <>
                    <PlusCircle className="h-4 w-4 mr-2" />
                    Create Reminder
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
