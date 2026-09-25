import { Card, CardContent } from '@/components/ui/card'
import { Sparkles } from 'lucide-react'

export function SplitHowItWorksCard() {
  return (
    <Card className="border-border/60 bg-muted/20">
      <CardContent className="p-4 flex items-start gap-3 text-xs text-muted-foreground">
        <Sparkles className="h-4 w-4 text-indigo-500 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-foreground">How Multi-Transaction Reconciliation Works: </span>
          The agent uses combinatorial subset-sum optimization combined with vendor name and acronym matching. It scans through unallocated deposits in the bank ledger to locate sets of 2 to 5 partial payments whose sum equals the total invoiced amount, allowing accounts payable teams to easily resolve tranche, milestone, and split payments.
        </div>
      </CardContent>
    </Card>
  )
}
