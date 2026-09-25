import { FileSpreadsheet, ShieldCheck } from 'lucide-react'
import { Badge } from '../ui/badge'

export function AuthHeader() {
  return (
    <div className="text-center mb-6">
      <div className="inline-flex items-center justify-center h-14 w-14 rounded-2xl bg-indigo-600 text-white shadow-xl shadow-indigo-600/25 mb-3">
        <FileSpreadsheet className="w-7 h-7" />
      </div>
      <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
        SynaptiFi CFO
      </h1>
      <p className="text-xs text-muted-foreground mt-1">
        Autonomous Finance Operations • Financial Reconciliation & Audit
      </p>
      <div className="flex items-center justify-center gap-2 mt-2.5">
        <Badge
          variant="outline"
          className="bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800 text-[10px] py-0.5 px-2.5"
        >
          <ShieldCheck className="w-3 h-3 mr-1" />
          Enterprise Authentication & Tenancy
        </Badge>
      </div>
    </div>
  )
}
