import React from 'react'
import { Receipt } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

interface TaxTypeBreakdownPillsProps {
  taxTypeBreakdown: Record<string, number> | undefined
  taxTypeFilter: string
  onTaxTypeFilterChange: (type: string) => void
}

export const TaxTypeBreakdownPills: React.FC<TaxTypeBreakdownPillsProps> = ({
  taxTypeBreakdown,
  taxTypeFilter,
  onTaxTypeFilterChange,
}) => {
  if (!taxTypeBreakdown || Object.keys(taxTypeBreakdown).length === 0) {
    return null
  }

  return (
    <div className="flex flex-wrap items-center gap-2 p-3 bg-muted/30 border border-border/50 rounded-xl">
      <span className="text-xs font-medium text-muted-foreground mr-1 flex items-center gap-1.5">
        <Receipt className="h-3.5 w-3.5" />
        Tax Class Breakdown:
      </span>
      {Object.entries(taxTypeBreakdown).map(([type, count]) => (
        <Badge
          key={type}
          variant="outline"
          className={`cursor-pointer transition-colors ${
            taxTypeFilter.toUpperCase() === type.toUpperCase()
              ? 'bg-primary text-primary-foreground border-primary'
              : 'bg-background hover:bg-muted'
          }`}
          onClick={() => {
            onTaxTypeFilterChange(taxTypeFilter.toUpperCase() === type.toUpperCase() ? 'all' : type)
          }}
        >
          {type}: {count} {count === 1 ? 'invoice' : 'invoices'}
        </Badge>
      ))}
      {taxTypeFilter !== 'all' && (
        <Button
          variant="ghost"
          size="sm"
          className="h-6 px-2 text-xs text-muted-foreground hover:text-foreground"
          onClick={() => onTaxTypeFilterChange('all')}
        >
          Reset tax filter
        </Button>
      )}
    </div>
  )
}
