import React from 'react'
import { Download, Database, RotateCcw, Loader2 } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

interface FileMergeActionHubProps {
  mergeType: 'invoices' | 'bank_ledger'
  onDownloadCSV: () => void
  onDirectImport: () => void
  onReset: () => void
  isImporting: boolean
}

export const FileMergeActionHub: React.FC<FileMergeActionHubProps> = ({
  mergeType,
  onDownloadCSV,
  onDirectImport,
  onReset,
  isImporting,
}) => {
  return (
    <Card className="border-border/60 bg-muted/20">
      <CardContent className="p-4 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="space-y-0.5">
          <h3 className="text-sm font-semibold text-foreground">
            Ready to Export or Ingest
          </h3>
          <p className="text-xs text-muted-foreground">
            Download the clean consolidated CSV to your computer, or import all records directly into the financial ledger.
          </p>
        </div>

        <div className="flex items-center gap-2.5 w-full md:w-auto">
          <Button
            type="button"
            variant="outline"
            onClick={onDownloadCSV}
            className="flex-1 md:flex-initial text-xs font-semibold"
          >
            <Download className="h-3.5 w-3.5 mr-1.5 text-blue-500" />
            Download Merged CSV
          </Button>

          <Button
            type="button"
            onClick={onDirectImport}
            disabled={isImporting}
            className="flex-1 md:flex-initial text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
          >
            {isImporting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                Importing...
              </>
            ) : (
              <>
                <Database className="h-3.5 w-3.5 mr-1.5" />
                {mergeType === 'invoices'
                  ? 'Direct Import to Invoices'
                  : 'Direct Import to Bank Ledger'}
              </>
            )}
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onReset}
            className="text-xs text-muted-foreground hover:text-foreground cursor-pointer"
            title="Merge a new set of files"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
