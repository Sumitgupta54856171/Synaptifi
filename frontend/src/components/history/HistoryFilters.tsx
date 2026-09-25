import { Calendar, Search, RotateCcw, Download } from 'lucide-react'
import { CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

interface HistoryFiltersProps {
  totalCount: number
  filteredCount: number
  searchTerm: string
  startDate: string
  endDate: string
  filterType: 'all' | 'paid' | 'rejected'
  loading: boolean
  onSearchChange: (val: string) => void
  onStartDateChange: (val: string) => void
  onEndDateChange: (val: string) => void
  onFilterTypeChange: (tab: 'all' | 'paid' | 'rejected') => void
  onResetDates: () => void
  onQuickDate: (preset: 'all' | 'this_month' | 'last_30_days' | 'this_year') => void
  onExportCSV: () => void
}

export function HistoryFilters({
  filteredCount,
  searchTerm,
  startDate,
  endDate,
  filterType,
  loading,
  onSearchChange,
  onStartDateChange,
  onEndDateChange,
  onFilterTypeChange,
  onResetDates,
  onQuickDate,
  onExportCSV,
}: HistoryFiltersProps) {
  return (
    <div className="flex flex-col gap-4 pb-4">
      {/* Header row: Title + Record count badge, and Export CSV button */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <CardTitle className="text-base font-bold">Audit History Records</CardTitle>
            <Badge variant="secondary" className="px-2 py-0.5 text-xs">
              {filteredCount} Invoices
            </Badge>
          </div>
          <CardDescription className="text-xs mt-0.5">
            Showing closed items with AI reasoning, date filters, and reviewer notes
          </CardDescription>
        </div>

        <div className="flex items-center gap-2">
          <Button
            onClick={onExportCSV}
            disabled={loading || filteredCount === 0}
            size="sm"
            className="gap-2 font-medium shadow-xs"
            variant="default"
          >
            <Download className="h-4 w-4" />
            Export CSV
            {filteredCount > 0 && (
              <span className="ml-1 text-[11px] bg-primary-foreground/20 px-1.5 py-0.5 rounded-full font-mono">
                {filteredCount}
              </span>
            )}
          </Button>
        </div>
      </div>

      {/* Filter Toolbar: Date range picker, quick presets, search, and status tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border/60">
        {/* Date Filters & Presets */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium mr-1">
            <Calendar className="h-3.5 w-3.5" />
            <span>Date Range:</span>
          </div>

          <div className="flex items-center gap-1.5">
            <Input
              type="date"
              aria-label="Start date"
              value={startDate}
              onChange={(e) => onStartDateChange(e.target.value)}
              className="h-8 text-xs w-36 px-2"
              placeholder="From"
            />
            <span className="text-xs text-muted-foreground">to</span>
            <Input
              type="date"
              aria-label="End date"
              value={endDate}
              onChange={(e) => onEndDateChange(e.target.value)}
              className="h-8 text-xs w-36 px-2"
              placeholder="To"
            />
            {(startDate || endDate) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onResetDates}
                title="Clear date filter"
                className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground"
              >
                <RotateCcw className="h-3.5 w-3.5 mr-1" />
                Reset
              </Button>
            )}
          </div>

          {/* Quick Presets */}
          <div className="hidden lg:flex items-center gap-1 bg-muted/50 p-0.5 rounded-md border border-border/50 text-[11px]">
            <button
              type="button"
              onClick={() => onQuickDate('this_month')}
              className="px-2 py-0.5 rounded hover:bg-background hover:text-foreground transition text-muted-foreground"
            >
              This Month
            </button>
            <button
              type="button"
              onClick={() => onQuickDate('last_30_days')}
              className="px-2 py-0.5 rounded hover:bg-background hover:text-foreground transition text-muted-foreground"
            >
              Last 30 Days
            </button>
            <button
              type="button"
              onClick={() => onQuickDate('this_year')}
              className="px-2 py-0.5 rounded hover:bg-background hover:text-foreground transition text-muted-foreground"
            >
              This Year
            </button>
          </div>
        </div>

        {/* Search and Status Tabs */}
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-56">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Search vendor or notes..."
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              className="pl-8 h-8 text-xs"
            />
          </div>

          <div className="flex items-center gap-1 bg-muted/60 p-0.5 rounded-lg border border-border">
            {(['all', 'paid', 'rejected'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => onFilterTypeChange(tab)}
                className={`px-3 py-1 rounded-md text-[11px] font-medium transition ${
                  filterType === tab
                    ? 'bg-background text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {tab === 'all'
                  ? 'All'
                  : tab === 'paid'
                  ? 'Paid'
                  : 'Rejected'}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
