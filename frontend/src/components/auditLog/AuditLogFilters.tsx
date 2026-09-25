import { Input } from '@/components/ui/input'
import { Search } from 'lucide-react'
import type { Company } from '../../types'

interface AuditLogFiltersProps {
  searchTerm: string
  resourceFilter: string
  companyFilter: string
  companies: Company[]
  onSearchTermChange: (val: string) => void
  onResourceFilterChange: (val: string) => void
  onCompanyFilterChange: (val: string) => void
}

export function AuditLogFilters({
  searchTerm,
  resourceFilter,
  companyFilter,
  companies,
  onSearchTermChange,
  onResourceFilterChange,
  onCompanyFilterChange,
}: AuditLogFiltersProps) {
  return (
    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 bg-card p-3 rounded-xl border border-border/80 shadow-xs">
      <div className="relative flex-1">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search by actor email, action, or resource..."
          value={searchTerm}
          onChange={(e) => onSearchTermChange(e.target.value)}
          className="pl-8 text-xs h-9"
        />
      </div>

      <div className="flex items-center gap-2">
        <select
          value={resourceFilter}
          onChange={(e) => onResourceFilterChange(e.target.value)}
          className="h-9 rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          <option value="ALL">All Resource Types</option>
          <option value="invoice">Invoices</option>
          <option value="bank_ledger">Bank Ledger</option>
          <option value="reconciliation">Reconciliation</option>
          <option value="company">Companies</option>
          <option value="team">Team Members</option>
          <option value="role">Roles &amp; RBAC</option>
          <option value="api_key">API Keys</option>
          <option value="webhook">Webhooks</option>
        </select>

        <select
          value={companyFilter}
          onChange={(e) => onCompanyFilterChange(e.target.value)}
          className="h-9 rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          <option value="ALL">All Entities</option>
          {companies.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}
