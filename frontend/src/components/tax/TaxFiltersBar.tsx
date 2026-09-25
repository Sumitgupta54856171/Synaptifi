import React from 'react'
import { Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

interface TaxFiltersBarProps {
  totalCount: number
  searchQuery: string
  onSearchQueryChange: (query: string) => void
  taxFilter: 'all' | 'tax_only' | 'standard_only'
  onTaxFilterChange: (filter: 'all' | 'tax_only' | 'standard_only') => void
  invoiceTypeFilter: 'all' | 'general' | 'payment_terms'
  onInvoiceTypeFilterChange: (filter: 'all' | 'general' | 'payment_terms') => void
}

export const TaxFiltersBar: React.FC<TaxFiltersBarProps> = ({
  totalCount,
  searchQuery,
  onSearchQueryChange,
  taxFilter,
  onTaxFilterChange,
  invoiceTypeFilter,
  onInvoiceTypeFilterChange,
}) => {
  return (
    <div className="p-4 sm:p-6 border-b border-border/40">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <CardTitle className="text-lg font-semibold text-foreground flex items-center gap-2">
            Invoices Tax Register
            <Badge variant="secondary" className="font-mono text-xs">
              {totalCount} Total
            </Badge>
          </CardTitle>
          <CardDescription className="text-xs sm:text-sm mt-0.5">
            Breakdown of net subtotals, tax rates, calculated taxes, and AI reconciliation amounts.
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[200px] sm:min-w-[240px]">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search invoice or vendor..."
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              className="pl-8 text-xs sm:text-sm h-9"
            />
          </div>

          <select
            value={taxFilter}
            onChange={(e) => onTaxFilterChange(e.target.value as any)}
            aria-label="Filter by tax application status"
            className="h-9 px-3 rounded-md border border-input bg-background text-xs sm:text-sm font-medium shadow-xs focus:outline-none focus:ring-1 focus:ring-ring"
          >
            <option value="all">All Statuses</option>
            <option value="tax_only">Tax Applied Only</option>
            <option value="standard_only">Standard (No Tax)</option>
          </select>

          <select
            value={invoiceTypeFilter}
            onChange={(e) => onInvoiceTypeFilterChange(e.target.value as any)}
            aria-label="Filter by invoice contract terms"
            className="h-9 px-3 rounded-md border border-input bg-background text-xs sm:text-sm font-medium shadow-xs focus:outline-none focus:ring-1 focus:ring-ring"
          >
            <option value="all">All Invoice Types</option>
            <option value="general">General Invoices</option>
            <option value="payment_terms">Payment Terms Invoices</option>
          </select>
        </div>
      </div>
    </div>
  )
}
