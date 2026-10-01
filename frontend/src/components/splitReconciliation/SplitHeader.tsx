import { Button } from '@/components/ui/button'
import { Layers, UploadCloud } from 'lucide-react'

interface SplitHeaderProps {
  showUploadModal: boolean
  onToggleUploadModal: () => void
}

export function SplitHeader({
  showUploadModal,
  onToggleUploadModal,
}: SplitHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-6">
      <div>
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
            <Layers className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Multi-Transaction Reconciliation
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Automatically discovers when a single invoice was settled across 2 to 8 split bank deposits (e.g. $500 + $300 + $200 = $1,000).
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Button
          variant="outline"
          onClick={onToggleUploadModal}
          className="gap-1.5 text-xs font-medium border-border"
        >
          <UploadCloud className="h-4 w-4 text-muted-foreground" />
          {showUploadModal ? 'Hide Upload' : 'Upload Bank Statement'}
        </Button>
      </div>
    </div>
  )
}
