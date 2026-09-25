import { Bell, RefreshCw, PlusCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface RemindersHeaderProps {
  loading: boolean
  onRefresh: () => void
  onOpenCreate: () => void
}

export function RemindersHeader({
  loading,
  onRefresh,
  onOpenCreate,
}: RemindersHeaderProps) {
  return (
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
          onClick={onRefresh}
          disabled={loading}
          className="cursor-pointer"
        >
          <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>

        <Button
          size="sm"
          onClick={onOpenCreate}
          className="bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs cursor-pointer"
        >
          <PlusCircle className="h-4 w-4 mr-2" />
          Add Reminder
        </Button>
      </div>
    </div>
  )
}
