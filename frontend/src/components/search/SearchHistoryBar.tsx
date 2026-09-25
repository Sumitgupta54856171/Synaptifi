import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { History } from 'lucide-react'

interface SearchHistoryBarProps {
  history: Array<{ query: string; timestamp: string }>
  onSelectQuery: (q: string) => void
  onClearHistory: () => void
}

export function SearchHistoryBar({
  history,
  onSelectQuery,
  onClearHistory,
}: SearchHistoryBarProps) {
  if (history.length === 0) return null

  return (
    <Card className="border-border/40 bg-muted/20">
      <CardContent className="p-4 flex items-center justify-between text-xs text-muted-foreground">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4" />
          <span>Recent Queries in Session:</span>
          <div className="flex flex-wrap gap-2 ml-2">
            {history.map((h, i) => (
              <button
                key={i}
                type="button"
                onClick={() => onSelectQuery(h.query)}
                className="bg-background px-2.5 py-1 rounded-md border border-border/60 hover:text-foreground truncate max-w-[220px] cursor-pointer"
                title={h.query}
              >
                {h.query}
              </button>
            ))}
          </div>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-6 text-xs text-muted-foreground hover:text-rose-500 cursor-pointer"
          onClick={onClearHistory}
        >
          Clear
        </Button>
      </CardContent>
    </Card>
  )
}
