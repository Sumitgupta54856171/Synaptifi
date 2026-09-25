import { Badge } from '@/components/ui/badge'
import { ShieldCheck, Globe } from 'lucide-react'

interface CompaniesQuotaCardsProps {
  currentCount: number
  maxCompanies: number
}

export function CompaniesQuotaCards({ currentCount, maxCompanies }: CompaniesQuotaCardsProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div className="p-4 rounded-xl bg-card border border-border/80 shadow-xs flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
            <span>Entity Quota</span>
            <Badge variant="outline" className="text-[10px] font-mono">
              {currentCount} / {maxCompanies} Max
            </Badge>
          </div>
          <div className="w-full bg-muted rounded-full h-2 mt-2 overflow-hidden">
            <div
              className="bg-indigo-600 h-2 rounded-full transition-all duration-500"
              style={{
                width: `${Math.min(100, (currentCount / maxCompanies) * 100)}%`,
              }}
            />
          </div>
        </div>
        <p className="text-[11px] text-muted-foreground mt-3">
          {maxCompanies >= 10
            ? 'SynaptiFi Business plan allows up to 10 legal entities.'
            : 'Upgrade to Business plan ($300/mo) to unlock up to 10 legal entities.'}
        </p>
      </div>

      <div className="p-4 rounded-xl bg-card border border-border/80 shadow-xs flex items-center gap-3">
        <div className="h-10 w-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div>
          <div className="text-xs font-semibold text-foreground">Strict Multi-Tenant Isolation</div>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Invoices, bank transactions, and ledger entries are isolated per company with IDOR/BOLA enforcement.
          </p>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-card border border-border/80 shadow-xs flex items-center gap-3">
        <div className="h-10 w-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
          <Globe className="h-5 w-5" />
        </div>
        <div>
          <div className="text-xs font-semibold text-foreground">Multi-Currency Support</div>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Each legal subsidiary operates under its native ISO currency with independent fiscal calendars.
          </p>
        </div>
      </div>
    </div>
  )
}
