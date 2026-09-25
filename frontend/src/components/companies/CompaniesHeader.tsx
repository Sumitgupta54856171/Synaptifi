import { Button } from '@/components/ui/button'
import { Building2, Plus } from 'lucide-react'

interface CompaniesHeaderProps {
  canCreate: boolean
  onOpenCreate: () => void
}

export function CompaniesHeader({ canCreate, onOpenCreate }: CompaniesHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/80 pb-5">
      <div>
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-indigo-600/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              Legal Entities &amp; Multi-Company
            </h1>
            <p className="text-xs text-muted-foreground">
              Manage independent corporate entities, reporting currencies, and company isolation.
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Button
          onClick={onOpenCreate}
          disabled={!canCreate}
          className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs h-9 shadow-xs cursor-pointer"
        >
          <Plus className="h-4 w-4 mr-1.5" />
          Register Legal Entity
        </Button>
      </div>
    </div>
  )
}
