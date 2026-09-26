import { BookOpen, Search, X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'

interface DocsHeaderProps {
  searchQuery: string
  onSearchChange: (query: string) => void
  onSelectTag: (tag: string) => void
}

export function DocsHeader({ searchQuery, onSearchChange, onSelectTag }: DocsHeaderProps) {
  const quickTags = [
    { label: 'Upload Invoices', category: 'invoices' },
    { label: 'Tax & Subtotal', category: 'tax' },
    { label: '5-Layer Fee Protocol', category: 'reconciliation' },
    { label: 'Split Payments', category: 'splits-partials' },
    { label: 'Partial Match', category: 'splits-partials' },
    { label: 'Exception Review', category: 'exceptions' },
    { label: 'Troubleshooting', category: 'troubleshooting' },
  ]

  return (
    <div className="border-b border-border/80 pb-6 space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="h-9 w-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
                SynaptiFi Help Center &amp; Guides
                <Badge variant="outline" className="text-[10px] px-2 py-0.5 font-mono">
                  Customer Guide
                </Badge>
              </h1>
            </div>
          </div>
          <p className="text-xs text-muted-foreground mt-1.5">
            Step-by-step user guides, reconciliation walkthroughs, status definitions, and practical troubleshooting articles.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="gap-1.5 text-xs py-1 px-3">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="font-medium text-emerald-800 dark:text-emerald-300">Live Assistance Available</span>
          </Badge>
        </div>
      </div>

      {/* Global Help Center Search Bar */}
      <div className="relative max-w-2xl">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          type="text"
          placeholder="Search guides, workflows, statuses, or 'What should I do if...' (e.g. tax, partial payment, wire fee)"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className="pl-10 pr-10 py-2.5 text-xs h-10 rounded-xl bg-background border-border shadow-xs focus-visible:ring-indigo-500"
        />
        {searchQuery && (
          <Button
            size="icon"
            variant="ghost"
            onClick={() => onSearchChange('')}
            className="absolute right-2 top-1/2 -translate-y-1/2 h-6 w-6 text-muted-foreground hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>

      {/* Quick Filter Tags */}
      <div className="flex items-center gap-1.5 flex-wrap text-xs text-muted-foreground pt-1">
        <span className="font-medium text-foreground mr-1 text-[11px]">Popular Topics:</span>
        {quickTags.map((tag) => (
          <button
            key={tag.label}
            onClick={() => onSelectTag(tag.category)}
            className="px-2.5 py-1 rounded-lg bg-muted/60 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 hover:text-indigo-600 dark:hover:text-indigo-400 text-[11px] font-medium transition-colors border border-transparent hover:border-indigo-200 dark:hover:border-indigo-800"
          >
            {tag.label}
          </button>
        ))}
      </div>
    </div>
  )
}
