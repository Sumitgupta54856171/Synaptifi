import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Building2,
  CheckCircle2,
  Edit2,
  Trash2,
  Loader2,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Company } from '../../types'

interface CompaniesTableProps {
  companies: Company[]
  activeCompanyId: number | null
  loading: boolean
  onSetActive: (company: Company) => void
  onOpenEdit: (company: Company) => void
  onDelete: (company: Company) => void
  onOpenCreate: () => void
}

export function CompaniesTable({
  companies,
  activeCompanyId,
  loading,
  onSetActive,
  onOpenEdit,
  onDelete,
  onOpenCreate,
}: CompaniesTableProps) {
  return (
    <div className="bg-card border border-border rounded-xl shadow-xs overflow-hidden">
      <div className="p-4 border-b border-border/80 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-foreground">Configured Legal Entities</h3>
          <p className="text-xs text-muted-foreground">
            Switching active entity updates your current financial workspace session.
          </p>
        </div>
        <Badge variant="secondary" className="text-xs font-medium">
          {companies.length} Active {companies.length === 1 ? 'Entity' : 'Entities'}
        </Badge>
      </div>

      {loading ? (
        <div className="p-12 flex flex-col items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
          <p className="text-xs">Loading legal entities...</p>
        </div>
      ) : companies.length === 0 ? (
        <div className="p-12 text-center text-muted-foreground space-y-3">
          <Building2 className="h-10 w-10 mx-auto opacity-40" />
          <p className="text-sm">No legal entities found.</p>
          <Button
            size="sm"
            onClick={onOpenCreate}
            className="bg-indigo-600 text-white text-xs cursor-pointer"
          >
            Create Your First Entity
          </Button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border/80 bg-muted/40 text-muted-foreground font-semibold">
                <th className="py-3 px-4">Entity Name &amp; Details</th>
                <th className="py-3 px-4">Currency</th>
                <th className="py-3 px-4">Jurisdiction</th>
                <th className="py-3 px-4">Tax / EIN ID</th>
                <th className="py-3 px-4">Workspace Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {companies.map((comp) => {
                const isActive = activeCompanyId === comp.id
                return (
                  <tr
                    key={comp.id}
                    className={cn(
                      'hover:bg-muted/30 transition-colors',
                      isActive && 'bg-indigo-50/40 dark:bg-indigo-950/20'
                    )}
                  >
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={cn(
                            'h-8 w-8 rounded-lg flex items-center justify-center font-bold text-xs shrink-0',
                            isActive
                              ? 'bg-indigo-600 text-white shadow-xs'
                              : 'bg-muted text-muted-foreground'
                          )}
                        >
                          {comp.name.substring(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <div className="font-semibold text-foreground flex items-center gap-1.5">
                            {comp.name}
                            {comp.is_default && (
                              <Badge variant="secondary" className="text-[9px] px-1.5 py-0 uppercase">
                                Primary / Default
                              </Badge>
                            )}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {comp.legal_name || 'Legal name not specified'}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 font-mono font-medium">
                      <Badge variant="outline" className="text-[10px]">
                        {comp.currency}
                      </Badge>
                    </td>

                    <td className="py-3.5 px-4 text-foreground">{comp.country || 'Global'}</td>

                    <td className="py-3.5 px-4 font-mono text-muted-foreground">
                      {comp.tax_id || '—'}
                    </td>

                    <td className="py-3.5 px-4">
                      {isActive ? (
                        <Badge className="bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 gap-1 text-[10px] font-medium">
                          <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                          Active Context
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-[10px] text-muted-foreground">
                          Standby
                        </Badge>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {!isActive && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => onSetActive(comp)}
                            className="h-7 text-[11px] px-2.5 font-medium hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-950/60 cursor-pointer"
                          >
                            Switch Context
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => onOpenEdit(comp)}
                          className="h-7 w-7 text-muted-foreground hover:text-foreground cursor-pointer"
                          title="Edit Entity Details"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        {!comp.is_default && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => onDelete(comp)}
                            className="h-7 w-7 text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                            title="Delete Entity"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
