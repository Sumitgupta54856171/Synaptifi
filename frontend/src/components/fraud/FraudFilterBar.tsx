import { ShieldCheck, Lock, AlertTriangle, Building, Search, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

interface FraudFilterBarProps {
  activeTab: 'all' | 'clean' | 'quarantined' | 'flagged' | 'vendors'
  setActiveTab: (tab: 'all' | 'clean' | 'quarantined' | 'flagged' | 'vendors') => void
  totalCount: number
  cleanCount: number
  quarantinedCount: number
  flaggedCount: number
  vendorsCount: number
  searchTerm: string
  setSearchTerm: (term: string) => void
  onOpenAddVendor: () => void
}

export function FraudFilterBar({
  activeTab,
  setActiveTab,
  totalCount,
  cleanCount,
  quarantinedCount,
  flaggedCount,
  vendorsCount,
  searchTerm,
  setSearchTerm,
  onOpenAddVendor,
}: FraudFilterBarProps) {
  return (
    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pt-2">
      <div className="flex items-center gap-1.5 p-1 rounded-lg bg-muted/60 border border-border/70 overflow-x-auto w-full lg:w-auto">
        <button
          onClick={() => setActiveTab('all')}
          className={`px-2 sm:px-3 py-1.5 text-xs font-semibold rounded-md transition-all shrink-0 ${
            activeTab === 'all'
              ? 'bg-background text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          All ({totalCount})
        </button>
        <button
          onClick={() => setActiveTab('clean')}
          className={`px-2 sm:px-3 py-1.5 text-xs font-semibold rounded-md transition-all flex items-center gap-1.5 shrink-0 ${
            activeTab === 'clean'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Clean ({cleanCount})</span>
        </button>
        <button
          onClick={() => setActiveTab('quarantined')}
          className={`px-2 sm:px-3 py-1.5 text-xs font-semibold rounded-md transition-all flex items-center gap-1.5 shrink-0 ${
            activeTab === 'quarantined'
              ? 'bg-rose-600 text-white shadow-sm'
              : 'text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30'
          }`}
        >
          <Lock className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Quarantined ({quarantinedCount})</span>
        </button>
        <button
          onClick={() => setActiveTab('flagged')}
          className={`px-2 sm:px-3 py-1.5 text-xs font-semibold rounded-md transition-all flex items-center gap-1.5 shrink-0 ${
            activeTab === 'flagged'
              ? 'bg-amber-600 text-white shadow-sm'
              : 'text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30'
          }`}
        >
          <AlertTriangle className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Review ({flaggedCount})</span>
        </button>
        <button
          onClick={() => setActiveTab('vendors')}
          className={`px-2 sm:px-3 py-1.5 text-xs font-semibold rounded-md transition-all flex items-center gap-1.5 shrink-0 ${
            activeTab === 'vendors'
              ? 'bg-background text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Building className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Vendors ({vendorsCount})</span>
        </button>
      </div>

      <div className="flex items-center gap-2 flex-wrap w-full lg:w-auto">
        {activeTab === 'vendors' && (
          <Button
            size="sm"
            variant="outline"
            onClick={onOpenAddVendor}
            className="gap-1.5 text-xs h-9 px-3"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Register Vendor</span>
          </Button>
        )}
        <div className="relative w-full sm:w-64 lg:w-48">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Search vendor, invoice, email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-8 h-9 text-xs"
          />
        </div>
      </div>
    </div>
  )
}
