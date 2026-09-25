import React from 'react'
import { AlertTriangle, RefreshCw, Download, Mail } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface AlertsHeaderProps {
  loading: boolean
  onRefresh: () => void
  onExportCSV: () => void
  onOpenEmailModal: () => void
}

export const AlertsHeader: React.FC<AlertsHeaderProps> = ({
  loading,
  onRefresh,
  onExportCSV,
  onOpenEmailModal,
}) => {
  return (
    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 p-4 lg:p-0">
      <div className="flex items-start gap-3">
        <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shrink-0">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Alert Center &amp; 48h Escalations
          </h1>
          <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
            Track unresolved invoice discrepancies, monitor 48-hour return follow-ups, and dispatch executive CSV reports to your email.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 flex-wrap mt-2 lg:mt-0">
        <Button
          variant="outline"
          size="sm"
          onClick={onRefresh}
          disabled={loading}
          className="cursor-pointer h-9 px-3"
        >
          <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">Refresh</span>
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={onExportCSV}
          className="cursor-pointer h-9 px-3"
        >
          <Download className="h-4 w-4 mr-2" />
          <span className="hidden sm:inline">Export CSV</span>
        </Button>

        <Button
          size="sm"
          onClick={onOpenEmailModal}
          className="bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs cursor-pointer h-9 px-3"
        >
          <Mail className="h-4 w-4 mr-2" />
          <span className="hidden sm:inline">Send CSV to Email</span>
        </Button>
      </div>
    </div>
  )
}
