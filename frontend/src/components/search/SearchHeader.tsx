import { Badge } from '@/components/ui/badge'
import { Sparkles } from 'lucide-react'

export function SearchHeader() {
  return (
    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-border/40 pb-5">
      <div>
        <div className="flex items-center gap-2.5">
          <div className="h-10 w-10 rounded-xl bg-purple-600/10 text-purple-600 dark:text-purple-400 flex items-center justify-center">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
              Search &amp; Financial Intelligence
              <Badge
                variant="outline"
                className="bg-purple-50 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300 border-purple-200 dark:border-purple-800"
              >
                Invoices &amp; Bank Ledger
              </Badge>
            </h1>
            <p className="text-sm text-muted-foreground">
              Universal search across Invoices and Bank Ledger transactions (e.g. Transaction ID 11, TXN-11, #11), vendors, and AI reconciliation intel.
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Badge variant="secondary" className="font-normal text-xs py-1 px-2.5 flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          Universal Search Online
        </Badge>
      </div>
    </div>
  )
}
