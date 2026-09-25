import { Card, CardContent } from '@/components/ui/card'
import { AlertCircle, Landmark, Layers } from 'lucide-react'

interface SplitMetricsCardsProps {
  exceptionsCount: number
  unmatchedLedgersCount: number
  candidatesCount: number
}

export function SplitMetricsCards({
  exceptionsCount,
  unmatchedLedgersCount,
  candidatesCount,
}: SplitMetricsCardsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <Card className="bg-card border-border/80">
        <CardContent className="p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Pending Exceptions</p>
            <p className="text-2xl font-bold text-foreground mt-1">{exceptionsCount}</p>
          </div>
          <div className="p-2.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
            <AlertCircle className="h-5 w-5" />
          </div>
        </CardContent>
      </Card>

      <Card className="bg-card border-border/80">
        <CardContent className="p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Unmatched Bank Transactions</p>
            <p className="text-2xl font-bold text-foreground mt-1">{unmatchedLedgersCount}</p>
          </div>
          <div className="p-2.5 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
            <Landmark className="h-5 w-5" />
          </div>
        </CardContent>
      </Card>

      <Card className="bg-card border-border/80">
        <CardContent className="p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Discovered Split Matches</p>
            <p className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 mt-1">
              {candidatesCount}
            </p>
          </div>
          <div className="p-2.5 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
            <Layers className="h-5 w-5" />
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
