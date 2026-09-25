import React from 'react'
import { Search } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import type { AlertIssueListResponse } from '../../types'

interface AlertsFilterBarProps {
  searchTerm: string
  onSearchChange: (value: string) => void
  statusFilter: 'all' | 'open' | 'overdue_48h' | 'resolved'
  onStatusFilterChange: (status: 'all' | 'open' | 'overdue_48h' | 'resolved') => void
  data: AlertIssueListResponse | null | undefined
}

export const AlertsFilterBar: React.FC<AlertsFilterBarProps> = ({
  searchTerm,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  data,
}) => {
  return (
    <Card className="border-border shadow-xs">
      <CardContent className="pt-4 pb-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="relative w-full lg:max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by vendor, invoice ID, or issue..."
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              className="pl-9 bg-background h-9"
            />
          </div>

          <div className="flex items-center gap-1.5 w-full lg:w-auto overflow-x-auto pb-1 lg:pb-0">
            <Button
              variant={statusFilter === 'all' ? 'default' : 'outline'}
              size="sm"
              onClick={() => onStatusFilterChange('all')}
              className="cursor-pointer text-xs h-8 px-3"
            >
              All ({data?.total_issues ?? 0})
            </Button>
            <Button
              variant={statusFilter === 'open' ? 'default' : 'outline'}
              size="sm"
              onClick={() => onStatusFilterChange('open')}
              className="cursor-pointer text-xs h-8 px-3"
            >
              Open ({data?.open_count ?? 0})
            </Button>
            <Button
              variant={statusFilter === 'overdue_48h' ? 'default' : 'outline'}
              size="sm"
              onClick={() => onStatusFilterChange('overdue_48h')}
              className="cursor-pointer text-xs h-8 px-3 text-rose-600 dark:text-rose-400"
            >
              &gt; 48h ({data?.overdue_48h_count ?? 0})
            </Button>
            <Button
              variant={statusFilter === 'resolved' ? 'default' : 'outline'}
              size="sm"
              onClick={() => onStatusFilterChange('resolved')}
              className="cursor-pointer text-xs h-8 px-3 text-emerald-600 dark:text-emerald-400"
            >
              Resolved ({data?.resolved_count ?? 0})
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
