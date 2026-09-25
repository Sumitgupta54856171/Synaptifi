import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Search, Sparkles, Loader2, X, HelpCircle, ChevronRight } from 'lucide-react'

interface SearchInputBarProps {
  query: string
  loading: boolean
  suggestions: string[]
  hasHistory: boolean
  onQueryChange: (val: string) => void
  onSearch: (customQuery?: string) => void
  onSelectSuggestion: (suggestion: string) => void
}

export function SearchInputBar({
  query,
  loading,
  suggestions,
  hasHistory,
  onQueryChange,
  onSearch,
  onSelectSuggestion,
}: SearchInputBarProps) {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      onSearch()
    }
  }

  return (
    <Card className="border-border/60 shadow-sm bg-gradient-to-b from-background to-muted/20">
      <CardContent className="p-5 space-y-4">
        <div className="relative flex items-center">
          <Search className="absolute left-4 h-5 w-5 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search by transaction ID (#11, TXN-11), invoice number, vendor, or natural language query..."
            className="h-14 pl-12 pr-28 text-sm sm:text-base rounded-2xl border-border/80 shadow-xs focus-visible:ring-2 focus-visible:ring-purple-500 bg-background"
          />
          {query && (
            <button
              type="button"
              onClick={() => onQueryChange('')}
              className="absolute right-24 text-muted-foreground hover:text-foreground p-1 cursor-pointer"
              title="Clear input"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <Button
            type="button"
            disabled={loading || !query.trim()}
            onClick={() => onSearch()}
            className="absolute right-2 h-10 px-4 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-semibold text-xs shadow-xs cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                Searching...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 mr-1.5" />
                Ask AI
              </>
            )}
          </Button>
        </div>

        {/* Quick Prompt Suggestion Pills */}
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="flex items-center gap-1 font-medium">
              <HelpCircle className="h-3.5 w-3.5 text-purple-500" />
              Suggested Questions (Click to Ask):
            </span>
            {hasHistory && (
              <span className="text-[11px] text-muted-foreground">Recent searches saved below</span>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {suggestions.map((s, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onSelectSuggestion(s)}
                className="text-left text-xs bg-muted/70 hover:bg-purple-50 hover:text-purple-700 dark:hover:bg-purple-950/40 dark:hover:text-purple-300 border border-border/60 rounded-full px-3 py-1.5 transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <span>{s}</span>
                <ChevronRight className="h-3 w-3 opacity-60" />
              </button>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
