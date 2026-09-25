import { Bell, DollarSign, FileText, CheckCircle2 } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'

interface ReminderStatsCardsProps {
  stats: {
    total: number
    active: number
    paymentDue: number
    invoiceGen: number
    completed: number
  }
}

export function ReminderStatsCards({ stats }: ReminderStatsCardsProps) {
  return (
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
  )
}
