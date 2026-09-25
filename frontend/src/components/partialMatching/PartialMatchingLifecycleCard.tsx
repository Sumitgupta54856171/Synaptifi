import { Sparkles } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'

export function PartialMatchingLifecycleCard() {
  return (
    <Card className="bg-gradient-to-br from-teal-500/5 to-indigo-500/5 border-border/80">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-teal-600" />
          Autonomous Partial Payment Lifecycle
        </CardTitle>
        <CardDescription className="text-xs">
          How Synaptifi handles multi-tranche settlements seamlessly with core AI reconciliation:
        </CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-muted-foreground">
        <div className="p-3 rounded-lg bg-background/80 border border-border/60 space-y-1">
          <p className="font-semibold text-foreground">1. Autonomous Detection</p>
          <p>
            When a received deposit is less than the invoice total, AI flags it as an exception with partial payment diagnostics without failing the reconciliation run.
          </p>
        </div>
        <div className="p-3 rounded-lg bg-background/80 border border-border/60 space-y-1">
          <p className="font-semibold text-foreground">2. Human Review &amp; Alerts</p>
          <p>
            Reviewers accept the correlation. The system credits the transaction, computes remaining balance, creates an active Reminder, logs an Alert, and notifies the vendor.
          </p>
        </div>
        <div className="p-3 rounded-lg bg-background/80 border border-border/60 space-y-1">
          <p className="font-semibold text-foreground">3. Full Completion Approval</p>
          <p>
            Subsequent deposits continue to match against the remaining balance. Once 100% of the invoice is covered, it transitions to fully 'paid' and closes reminders.
          </p>
        </div>
      </CardContent>
    </Card>
  )
}
