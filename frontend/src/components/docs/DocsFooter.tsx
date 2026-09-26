import { BookOpen, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'

export function DocsFooter() {
  return (
    <footer className="border-t border-border/80 bg-background/50 py-8 text-xs text-muted-foreground mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <div className="h-6 w-6 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
            <BookOpen className="h-3.5 w-3.5" />
          </div>
          <span className="font-semibold text-foreground">SynaptiFi Customer Knowledge Base</span>
          <span className="text-[11px] text-muted-foreground">© {new Date().getFullYear()} SynaptiFi Inc.</span>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <Link to="/docs" className="hover:text-foreground transition-colors">Help Center</Link>
          <Link to="/support" className="hover:text-foreground transition-colors">Support Desk</Link>
          <span className="flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Public Knowledge Base</span>
          </span>
        </div>
      </div>
    </footer>
  )
}
