import { ChevronRight } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { HELP_CATEGORIES, type HelpCategory } from './docsData'

interface DocsSidebarProps {
  activeSection: string
  onSelectSection: (sectionId: string) => void
}

export function DocsSidebar({ activeSection, onSelectSection }: DocsSidebarProps) {
  const groups: { key: HelpCategory['group']; label: string }[] = [
    { key: 'START', label: 'GETTING STARTED' },
    { key: 'CORE', label: 'CORE OPERATIONS' },
    { key: 'AI & RECON', label: 'AI RECONCILIATION & MATCHING' },
    { key: 'GOVERNANCE', label: 'ADMINISTRATION & BILLING' },
    { key: 'GUIDES', label: 'WORKFLOWS & TROUBLESHOOTING' },
  ]

  return (
    <aside className="lg:col-span-3 space-y-4">
      <Card className="border-border shadow-xs sticky top-20">
        <CardHeader className="p-3.5 pb-2 border-b">
          <CardTitle className="text-[11px] font-bold uppercase font-mono text-muted-foreground tracking-wider flex items-center justify-between">
            <span>Help Center Topics</span>
            <span className="text-[10px] text-muted-foreground font-normal">{HELP_CATEGORIES.length} Modules</span>
          </CardTitle>
        </CardHeader>

        <CardContent className="p-2 max-h-[calc(100vh-180px)] overflow-y-auto space-y-4 text-xs">
          {groups.map((grp) => {
            const items = HELP_CATEGORIES.filter((c) => c.group === grp.key)
            if (items.length === 0) return null

            return (
              <div key={grp.key} className="space-y-1">
                <div className="px-2.5 py-1 text-[10px] font-bold font-mono tracking-wider text-muted-foreground/80 uppercase">
                  {grp.label}
                </div>
                {items.map((item) => {
                  const Icon = item.icon
                  const isSelected = activeSection === item.id

                  return (
                    <button
                      key={item.id}
                      onClick={() => onSelectSection(item.id)}
                      className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-left text-xs font-medium transition-all group ${
                        isSelected
                          ? 'bg-indigo-600 text-white font-semibold shadow-xs'
                          : 'text-muted-foreground hover:text-foreground hover:bg-muted/70'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0 pr-1">
                        <Icon className={`h-4 w-4 shrink-0 ${isSelected ? 'text-white' : 'text-muted-foreground group-hover:text-foreground'}`} />
                        <span className="truncate">{item.label}</span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {item.badge && !isSelected && (
                          <Badge variant={item.badgeVariant || 'outline'} className="text-[9px] px-1.5 py-0 h-4 leading-none">
                            {item.badge}
                          </Badge>
                        )}
                        <ChevronRight className={`h-3 w-3 transition-transform ${isSelected ? 'text-white rotate-90' : 'opacity-40'}`} />
                      </div>
                    </button>
                  )
                })}
              </div>
            )
          })}
        </CardContent>
      </Card>
    </aside>
  )
}
