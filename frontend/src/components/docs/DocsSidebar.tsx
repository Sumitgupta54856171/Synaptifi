import { ChevronRight } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { TOC_ITEMS } from './docsData'

interface DocsSidebarProps {
  activeSection: string
  onSelectSection: (section: any) => void
}

export function DocsSidebar({ activeSection, onSelectSection }: DocsSidebarProps) {
  return (
    <aside className="lg:col-span-3 space-y-4">
      <Card className="border-border">
        <CardHeader className="p-4 pb-2">
          <CardTitle className="text-xs font-bold uppercase font-mono text-muted-foreground tracking-wider">
            Table of Contents
          </CardTitle>
        </CardHeader>
        <CardContent className="p-2 space-y-1">
          {TOC_ITEMS.map((item) => {
            const Icon = item.icon
            const isSelected = activeSection === item.id
            return (
              <button
                key={item.id}
                onClick={() => onSelectSection(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-left transition-all ${
                  isSelected
                    ? 'bg-indigo-600 text-white font-semibold shadow-xs'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </div>
                <ChevronRight className={`h-3.5 w-3.5 transition-transform ${isSelected ? 'rotate-90' : 'opacity-40'}`} />
              </button>
            )
          })}
        </CardContent>
      </Card>
    </aside>
  )
}
