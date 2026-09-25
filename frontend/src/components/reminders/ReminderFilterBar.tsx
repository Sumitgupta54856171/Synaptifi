import { Search } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'

interface ReminderFilterBarProps {
  searchTerm: string
  categoryFilter: string
  statusFilter: string
  totalCount: number
  completedCount: number
  onSearchChange: (search: string) => void
  onCategoryFilterChange: (category: string) => void
  onStatusFilterChange: (status: string) => void
}

export function ReminderFilterBar({
  searchTerm,
  categoryFilter,
  statusFilter,
  totalCount,
  completedCount,
  onSearchChange,
  onCategoryFilterChange,
  onStatusFilterChange,
}: ReminderFilterBarProps) {
  return (
    <Card className="border-border shadow-xs">
      <CardContent className="pt-6">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          {/* Search Input */}
          <div className="relative w-full sm:max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by title, vendor, or notes..."
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              className="pl-9 bg-background"
            />
          </div>

          {/* Category Filter Tabs */}
          <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
            <Button
              variant={categoryFilter === 'all' ? 'default' : 'outline'}
              size="sm"
              onClick={() => onCategoryFilterChange('all')}
              className="cursor-pointer text-xs"
            >
              All ({totalCount})
            </Button>
            <Button
              variant={categoryFilter === 'payment_due' ? 'default' : 'outline'}
              size="sm"
              onClick={() => onCategoryFilterChange('payment_due')}
              className="cursor-pointer text-xs"
            >
              Payment Due
            </Button>
            <Button
              variant={categoryFilter === 'invoice_generation' ? 'default' : 'outline'}
              size="sm"
              onClick={() => onCategoryFilterChange('invoice_generation')}
              className="cursor-pointer text-xs"
            >
              Invoice Gen
            </Button>
            <Button
              variant={statusFilter === 'completed' ? 'default' : 'outline'}
              size="sm"
              onClick={() => onStatusFilterChange(statusFilter === 'completed' ? 'all' : 'completed')}
              className="cursor-pointer text-xs text-emerald-600 dark:text-emerald-400"
            >
              Completed ({completedCount})
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
