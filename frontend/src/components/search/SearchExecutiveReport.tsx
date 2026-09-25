import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Sparkles, Calendar, ArrowRight } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { AISearchQueryResponse } from '../../types'

interface SearchExecutiveReportProps {
  aiAnswer: string
  extractedEntities: AISearchQueryResponse['extracted_entities']
  suggestedFollowups?: string[]
  onSelectSuggestion: (s: string) => void
}

export function SearchExecutiveReport({
  aiAnswer,
  extractedEntities,
  suggestedFollowups,
  onSelectSuggestion,
}: SearchExecutiveReportProps) {
  return (
    <Card className="border-purple-200 dark:border-purple-900/60 shadow-sm bg-gradient-to-br from-purple-50/40 via-background to-transparent dark:from-purple-950/20">
      <CardHeader className="pb-3 border-b border-border/40">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base font-semibold flex items-center gap-2 text-foreground">
            <Sparkles className="h-4 w-4 text-purple-600" />
            AI Agent Financial Verdict &amp; Executive Report
          </CardTitle>
          <div className="flex items-center gap-2">
            {extractedEntities.detected_language && (
              <Badge variant="outline" className="text-[10px] uppercase font-mono">
                {extractedEntities.detected_language}
              </Badge>
            )}
            {extractedEntities.target_date && (
              <Badge variant="secondary" className="text-[10px] font-mono flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                {extractedEntities.target_date}
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-5 space-y-4">
        {/* Fully Styled Rich Markdown Parser */}
        <div className="text-foreground text-sm leading-relaxed space-y-2">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              h1: ({ node, ...props }) => (
                <h1
                  className="text-lg font-bold text-foreground mt-4 mb-2 pb-1.5 border-b border-border/60 flex items-center gap-2 text-purple-900 dark:text-purple-200"
                  {...props}
                />
              ),
              h2: ({ node, ...props }) => (
                <h2
                  className="text-base font-semibold text-foreground mt-4 mb-2 flex items-center gap-1.5 text-indigo-900 dark:text-indigo-200"
                  {...props}
                />
              ),
              h3: ({ node, ...props }) => (
                <h3 className="text-sm font-semibold text-foreground mt-3 mb-1.5" {...props} />
              ),
              p: ({ node, ...props }) => (
                <p className="text-sm text-foreground/90 leading-relaxed my-1.5" {...props} />
              ),
              ul: ({ node, ...props }) => (
                <ul className="list-disc list-inside space-y-1 my-2 text-sm text-foreground/90 pl-1" {...props} />
              ),
              ol: ({ node, ...props }) => (
                <ol className="list-decimal list-inside space-y-1 my-2 text-sm text-foreground/90 pl-1" {...props} />
              ),
              li: ({ node, ...props }) => <li className="text-sm leading-relaxed" {...props} />,
              blockquote: ({ node, ...props }) => (
                <blockquote
                  className="border-l-4 border-purple-500 bg-purple-500/10 dark:bg-purple-950/30 p-3.5 my-3 rounded-r-xl text-sm italic text-foreground shadow-2xs"
                  {...props}
                />
              ),
              table: ({ node, ...props }) => (
                <div className="overflow-x-auto my-3 rounded-xl border border-border/60 shadow-xs bg-card">
                  <table className="w-full text-xs border-collapse" {...props} />
                </div>
              ),
              thead: ({ node, ...props }) => (
                <thead className="bg-muted/80 border-b border-border/60 text-foreground font-semibold" {...props} />
              ),
              tbody: ({ node, ...props }) => (
                <tbody className="divide-y divide-border/40 bg-background/50" {...props} />
              ),
              tr: ({ node, ...props }) => (
                <tr className="hover:bg-muted/30 transition-colors" {...props} />
              ),
              th: ({ node, ...props }) => (
                <th
                  className="px-3.5 py-2.5 text-left font-semibold text-muted-foreground uppercase tracking-wider text-[11px]"
                  {...props}
                />
              ),
              td: ({ node, ...props }) => (
                <td className="px-3.5 py-2 text-foreground font-normal whitespace-nowrap" {...props} />
              ),
              hr: ({ node, ...props }) => <hr className="my-4 border-border/50" {...props} />,
              strong: ({ node, ...props }) => (
                <strong className="font-semibold text-foreground" {...props} />
              ),
              code: ({ node, ...props }) => (
                <code className="bg-muted px-1.5 py-0.5 rounded text-[11px] font-mono text-foreground" {...props} />
              ),
            }}
          >
            {aiAnswer}
          </ReactMarkdown>
        </div>

        {/* Contextual Follow-up Pills */}
        {suggestedFollowups && suggestedFollowups.length > 0 && (
          <div className="pt-3 border-t border-border/40 space-y-2">
            <p className="text-xs font-semibold text-muted-foreground flex items-center gap-1">
              <ArrowRight className="h-3.5 w-3.5 text-purple-500" />
              Suggested Follow-up Inquiries:
            </p>
            <div className="flex flex-wrap gap-2">
              {suggestedFollowups.map((followup, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onSelectSuggestion(followup)}
                  className="text-xs bg-background hover:bg-purple-50 hover:text-purple-700 dark:hover:bg-purple-950/50 dark:hover:text-purple-300 border border-border/80 rounded-lg px-3 py-1.5 transition text-left shadow-2xs cursor-pointer"
                >
                  {followup}
                </button>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
