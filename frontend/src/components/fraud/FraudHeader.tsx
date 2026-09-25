import {
  ShieldAlert,
  Download,
  FileCheck2,
  Database,
  Sparkles,
  Loader2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

interface FraudHeaderProps {
  onDownloadCleanCSV: () => void
  exportingCsv: boolean
  cleanCount: number
  onImportCleanInvoices: () => void
  importingClean: boolean
  onScanDbInvoices: () => void
  scanningDb: boolean
  onRunDemoScenarios: () => void
  loadingDemo: boolean
}

export function FraudHeader({
  onDownloadCleanCSV,
  exportingCsv,
  cleanCount,
  onImportCleanInvoices,
  importingClean,
  onScanDbInvoices,
  scanningDb,
  onRunDemoScenarios,
  loadingDemo,
}: FraudHeaderProps) {
  return (
    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-border/60 pb-5">
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white shadow-md shadow-indigo-500/20 shrink-0">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <div>
          <div className="flex items-center gap-2.5 mb-1.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              AI Fraud Shield & Anti-Impersonation
            </h1>
            <Badge variant="outline" className="text-xs bg-indigo-50/60 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800">
              Autonomous Defense
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground max-w-3xl">
            Real-time B2B payment protection: detects <span className="font-semibold text-foreground">Vendor Impersonation (Bank Hijacking)</span>, <span className="font-semibold text-foreground">Domain & Email Spoofing</span>, <span className="font-semibold text-foreground">Ghost Vendors (Shell Companies)</span>, and <span className="font-semibold text-foreground">Volume Anomalies</span>. Isolates threats and exports only verified correct invoices.
          </p>
        </div>
      </div>

      {/* Action Controls */}
      <div className="flex flex-wrap items-center gap-2 mt-2 lg:mt-0">
        <Button
          variant="default"
          size="sm"
          onClick={onDownloadCleanCSV}
          disabled={exportingCsv || cleanCount === 0}
          className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm gap-2 h-9 px-3"
        >
          {exportingCsv ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          <span className="hidden sm:inline">Download CSV ({cleanCount})</span>
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={onImportCleanInvoices}
          disabled={importingClean || cleanCount === 0}
          className="gap-2 border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 h-9 px-3"
        >
          {importingClean ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileCheck2 className="h-4 w-4" />}
          <span className="hidden sm:inline">Import Clean</span>
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={onScanDbInvoices}
          disabled={scanningDb}
          className="gap-2 h-9 px-3"
        >
          {scanningDb ? <Loader2 className="h-4 w-4 animate-spin" /> : <Database className="h-4 w-4" />}
          <span className="hidden sm:inline">Scan DB</span>
        </Button>

        <Button
          variant="secondary"
          size="sm"
          onClick={onRunDemoScenarios}
          disabled={loadingDemo}
          className="gap-2 bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 hover:bg-purple-100 h-9 px-3"
        >
          {loadingDemo ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          <span className="hidden sm:inline">Demo Vectors</span>
        </Button>
      </div>
    </div>
  )
}
