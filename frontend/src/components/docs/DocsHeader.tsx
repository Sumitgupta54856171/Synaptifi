import { BookOpen } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

export function DocsHeader() {
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/80 pb-5">
      <div>
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
            <BookOpen className="h-4 w-4" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            SynaptiFi Knowledge Base &amp; Docs
          </h1>
          <Badge variant="outline" className="text-[10px] px-2 py-0.5 font-mono">
            v2.0 Guide
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground mt-1.5">
          Comprehensive architectural specifications, mathematical protocols, and interactive workflow simulations.
        </p>
      </div>

      <div className="flex items-center gap-2">
        <Badge variant="secondary" className="gap-1 text-xs py-1 px-2.5">
          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>Autonomous Engine: Active</span>
        </Badge>
      </div>
    </div>
  )
}
