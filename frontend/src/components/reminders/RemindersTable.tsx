import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/table'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Bell,
  Calendar,
  Send,
  CheckCircle2,
  Trash2,
  RotateCcw,
  Loader2,
  PlusCircle,
} from 'lucide-react'
import type { ReminderItem } from '../../types'

export function renderReminderCategoryBadge(cat: string) {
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

interface RemindersTableProps {
  reminders: ReminderItem[]
  loading: boolean
  sendingId: number | null
  deletingId: number | null
  onOpenCreate: () => void
  onSendNow: (rem: ReminderItem) => void
  onToggleComplete: (rem: ReminderItem) => void
  onSnooze48h: (rem: ReminderItem) => void
  onDelete: (rem: ReminderItem) => void
}

export function RemindersTable({
  reminders,
  loading,
  sendingId,
  deletingId,
  onOpenCreate,
  onSendNow,
  onToggleComplete,
  onSnooze48h,
  onDelete,
}: RemindersTableProps) {
  return (
    <Card className="border-border shadow-xs">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-base font-semibold">Scheduled Email Reminders</CardTitle>
            <CardDescription className="text-xs">
              Email dispatches are sent autonomously to the registered user address.
            </CardDescription>
          </div>
          {reminders.length > 0 && (
            <Badge variant="outline" className="font-mono text-xs">
              {reminders.length} items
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
        ) : reminders.length === 0 ? (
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
              onClick={onOpenCreate}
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
                {reminders.map((rem) => {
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
                      <TableCell>{renderReminderCategoryBadge(rem.category)}</TableCell>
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
                            onClick={() => onSendNow(rem)}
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
                              onClick={() => onSnooze48h(rem)}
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
                            onClick={() => onToggleComplete(rem)}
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
                            onClick={() => onDelete(rem)}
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
  )
}
