import {
  FileText,
  ShieldCheck,
  Lock,
  AlertTriangle,
  Landmark,
  Mail,
  Building,
  TrendingUp,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import type { FraudDetectionSummary } from '../../types'

interface FraudKpiGridProps {
  summary: FraudDetectionSummary
  formatCurrency: (val: number) => string
}

export function FraudKpiGrid({ summary, formatCurrency }: FraudKpiGridProps) {
  return (
    <div className="space-y-3 lg:space-y-4">
      {/* KPI Overview Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 lg:gap-4">
        {/* Total Scanned */}
        <Card className="border border-border/70 shadow-sm bg-card">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-muted-foreground mb-1">
              <span className="text-xs font-medium uppercase tracking-wider">Total Scanned</span>
              <FileText className="h-4 w-4 text-blue-500" />
            </div>
            <div className="text-2xl font-bold tracking-tight text-foreground">{summary.total_scanned}</div>
            <p className="text-[11px] text-muted-foreground mt-1">Invoices passed through AI Shield</p>
          </CardContent>
        </Card>

        {/* Verified Clean */}
        <Card className="border border-emerald-500/30 shadow-sm bg-emerald-50/20 dark:bg-emerald-950/10">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400 mb-1">
              <span className="text-xs font-medium uppercase tracking-wider">Verified Clean</span>
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div className="text-2xl font-bold tracking-tight text-emerald-700 dark:text-emerald-300">
              {summary.clean_count}
            </div>
            <p className="text-[11px] text-emerald-600/80 dark:text-emerald-400/80 mt-1 font-medium">
              {formatCurrency(summary.clean_amount)} safe for payment
            </p>
          </CardContent>
        </Card>

        {/* Quarantined */}
        <Card className="border border-rose-500/30 shadow-sm bg-rose-50/20 dark:bg-rose-950/10">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-rose-700 dark:text-rose-400 mb-1">
              <span className="text-xs font-medium uppercase tracking-wider">Quarantined</span>
              <Lock className="h-4 w-4" />
            </div>
            <div className="text-2xl font-bold tracking-tight text-rose-700 dark:text-rose-300">
              {summary.quarantined_count}
            </div>
            <p className="text-[11px] text-rose-600/80 dark:text-rose-400/80 mt-1 font-medium">
              {formatCurrency(summary.quarantined_amount)} money movement blocked
            </p>
          </CardContent>
        </Card>

        {/* CFO Review Required */}
        <Card className="border border-amber-500/30 shadow-sm bg-amber-50/20 dark:bg-amber-950/10">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-amber-700 dark:text-amber-400 mb-1">
              <span className="text-xs font-medium uppercase tracking-wider">CFO Review</span>
              <AlertTriangle className="h-4 w-4" />
            </div>
            <div className="text-2xl font-bold tracking-tight text-amber-700 dark:text-amber-300">
              {summary.flagged_count}
            </div>
            <p className="text-[11px] text-amber-600/80 dark:text-amber-400/80 mt-1 font-medium">
              Ghost vendors & volume anomalies
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 4 Threat Detection Pillars */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 lg:gap-3">
        <div className="p-3.5 rounded-lg border border-border/70 bg-card flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground font-medium">1. Bank Account Hijack</p>
            <p className="text-lg font-bold text-foreground mt-0.5">{summary.bank_impersonation_count}</p>
          </div>
          <Landmark className="h-6 w-6 text-rose-500/70" />
        </div>

        <div className="p-3.5 rounded-lg border border-border/70 bg-card flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground font-medium">2. Domain / Spoofing</p>
            <p className="text-lg font-bold text-foreground mt-0.5">{summary.domain_spoofing_count}</p>
          </div>
          <Mail className="h-6 w-6 text-amber-500/70" />
        </div>

        <div className="p-3.5 rounded-lg border border-border/70 bg-card flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground font-medium">3. Ghost Shell Vendors</p>
            <p className="text-lg font-bold text-foreground mt-0.5">{summary.ghost_vendor_count}</p>
          </div>
          <Building className="h-6 w-6 text-yellow-500/70" />
        </div>

        <div className="p-3.5 rounded-lg border border-border/70 bg-card flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground font-medium">4. Historical Spikes</p>
            <p className="text-lg font-bold text-foreground mt-0.5">{summary.volume_anomaly_count}</p>
          </div>
          <TrendingUp className="h-6 w-6 text-purple-500/70" />
        </div>
      </div>
    </div>
  )
}
