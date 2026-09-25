import {
  LayoutGrid,
  FileText,
  Landmark,
  BarChart3,
  Sparkles,
} from 'lucide-react'

export type SearchTabKey = 'all' | 'invoices' | 'ledger' | 'charts' | 'report'

interface SearchTabsBarProps {
  activeTab: SearchTabKey
  invoiceCount: number
  ledgerCount: number
  onTabChange: (tab: SearchTabKey) => void
}

export function SearchTabsBar({
  activeTab,
  invoiceCount,
  ledgerCount,
  onTabChange,
}: SearchTabsBarProps) {
  const tabs = [
    { key: 'all' as const, label: 'Combined View', icon: LayoutGrid },
    { key: 'invoices' as const, label: `Invoices (${invoiceCount})`, icon: FileText },
    { key: 'ledger' as const, label: `Bank Ledger (${ledgerCount})`, icon: Landmark, iconColor: 'text-emerald-500' },
    { key: 'charts' as const, label: 'Financial Charts', icon: BarChart3 },
    { key: 'report' as const, label: 'AI Report', icon: Sparkles, iconColor: 'text-purple-500' },
  ]

  return (
    <div className="flex items-center justify-between border-b border-border/50 pb-3 overflow-hidden">
      <div className="flex items-center gap-1 p-1 bg-muted rounded-xl border border-border/60 text-xs overflow-x-auto max-w-full">
        {tabs.map((tab) => {
          const Icon = tab.icon
          const isActive = activeTab === tab.key
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => onTabChange(tab.key)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                isActive
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Icon className={`h-3.5 w-3.5 ${tab.iconColor || ''}`} />
              {tab.label}
            </button>
          )
        })}
      </div>

      <span className="text-xs text-muted-foreground hidden sm:block">
        {invoiceCount} invoices &bull; {ledgerCount} ledger records
      </span>
    </div>
  )
}
