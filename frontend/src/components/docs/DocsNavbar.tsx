import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, LayoutDashboard, LogIn, Menu, X, ArrowUpRight } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '../../context/AuthContext'

interface DocsNavbarProps {
  onSelectSection?: (sectionId: string) => void
}

export function DocsNavbar({ onSelectSection }: DocsNavbarProps) {
  const { isAuthenticated } = useAuth()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const quickNav = [
    { label: 'Getting Started', id: 'getting-started' },
    { label: 'Invoices & OCR', id: 'invoices' },
    { label: 'AI Reconciliation', id: 'reconciliation' },
    { label: 'Tax Engine', id: 'tax' },
    { label: 'Troubleshooting', id: 'troubleshooting' },
  ]

  const handleNavClick = (id: string) => {
    if (onSelectSection) {
      onSelectSection(id)
    }
    setMobileMenuOpen(false)
  }

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/80 bg-background/95 backdrop-blur-md supports-[backdrop-filter]:bg-background/80 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand & Badge */}
        <div className="flex items-center gap-6">
          <Link to="/docs" className="flex items-center gap-2.5 group">
            <div className="h-9 w-9 rounded-xl bg-linear-to-tr from-indigo-600 to-violet-500 text-white flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
              <BookOpen className="h-5 w-5" />
            </div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-base sm:text-lg tracking-tight text-foreground">
                Synapti<span className="text-indigo-600">Fi</span>
              </span>
              <Badge variant="outline" className="bg-indigo-50/50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800 text-[10px] font-mono py-0">
                Help Center
              </Badge>
            </div>
          </Link>

          {/* Desktop Category Shortcut Nav */}
          <nav className="hidden lg:flex items-center gap-1 text-xs">
            {quickNav.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className="px-3 py-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/70 transition-colors font-medium cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </nav>
        </div>

        {/* Right Actions: Back to App if logged in, Sign In if logged out */}
        <div className="flex items-center gap-2.5">
          {isAuthenticated ? (
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition-all hover:shadow-indigo-500/25"
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              <span>Back to App</span>
              <ArrowUpRight className="h-3 w-3 opacity-70" />
            </Link>
          ) : (
            <Link
              to="/member-login"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition-all hover:shadow-indigo-500/25"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Sign In</span>
            </Link>
          )}

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
            aria-label="Toggle Navigation"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-border bg-background p-4 space-y-2">
          <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">
            Documentation Modules
          </div>
          {quickNav.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-foreground hover:bg-muted cursor-pointer"
            >
              {item.label}
            </button>
          ))}
          <div className="pt-2 border-t border-border/60">
            {isAuthenticated ? (
              <Link
                to="/"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold"
              >
                <LayoutDashboard className="h-4 w-4" />
                <span>Return to App Dashboard</span>
              </Link>
            ) : (
              <Link
                to="/member-login"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold"
              >
                <LogIn className="h-4 w-4" />
                <span>Sign In to SynaptiFi</span>
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  )
}
