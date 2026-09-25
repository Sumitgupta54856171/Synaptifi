import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Sparkles, RefreshCw, Send } from 'lucide-react'
import type { CashFlowExplainResponse } from '../../types'

interface AiCfoTabProps {
  aiQuery: string
  aiLoading: boolean
  aiResponse: CashFlowExplainResponse | null
  currency: string
  onAiQueryChange: (val: string) => void
  onRunAiExplain: (customQuery?: string) => void
}

export function AiCfoTab({
  aiQuery,
  aiLoading,
  aiResponse,
  currency,
  onAiQueryChange,
  onRunAiExplain,
}: AiCfoTabProps) {
  const formatCurrency = (val: number | null | undefined) => {
    if (val === null || val === undefined) return '—'
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency === 'INR' ? 'INR' : 'USD',
      minimumFractionDigits: 2,
    }).format(val)
  }

  const samplePrompts = [
    'Why will cash decrease next week?',
    'Explain our cash runway and burn rate',
    'What are the largest upcoming payment spikes?',
    'How does the stress scenario impact our cash buffer?',
  ]

  return (
    <div className="space-y-6">
      <Card className="shadow-xs border-cyan-500/30">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-cyan-500" />
            AI CFO Treasury Intelligence Agent
          </CardTitle>
          <CardDescription className="text-xs">
            Ask executive natural-language questions about cash flow trajectories, runway, or upcoming payment obligations.
            The assistant cites verified records and explicit forecast assumptions.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input
              placeholder="e.g., Why will cash decrease next week? Explain our cash runway."
              value={aiQuery}
              onChange={(e) => onAiQueryChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') onRunAiExplain()
              }}
              className="text-xs sm:text-sm h-10"
            />
            <Button
              onClick={() => onRunAiExplain()}
              disabled={aiLoading || !aiQuery.trim()}
              className="gap-2 bg-cyan-600 hover:bg-cyan-700 text-white shrink-0 cursor-pointer"
            >
              {aiLoading ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              Ask CFO
            </Button>
          </div>

          {/* Sample Prompts */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[11px] text-muted-foreground">Suggested Inquiries:</span>
            {samplePrompts.map((sample) => (
              <Button
                key={sample}
                variant="outline"
                size="sm"
                className="h-6 text-[10px] px-2 text-muted-foreground hover:text-foreground cursor-pointer"
                onClick={() => {
                  onAiQueryChange(sample)
                  onRunAiExplain(sample)
                }}
              >
                {sample}
              </Button>
            ))}
          </div>

          {/* AI CFO Response Display */}
          {aiResponse && (
            <div className="p-4 sm:p-5 rounded-xl bg-card border border-border space-y-4 animate-in fade-in duration-300">
              <div className="flex items-center justify-between border-b border-border/60 pb-2">
                <span className="font-semibold text-xs text-foreground flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-cyan-500" />
                  Executive Treasury Briefing
                </span>
                <Badge variant="outline" className="text-[10px] font-mono">
                  As of {aiResponse.as_of_date}
                </Badge>
              </div>

              <div className="p-3 bg-muted/30 rounded-lg text-xs font-medium text-foreground leading-relaxed">
                {aiResponse.executive_summary}
              </div>

              <div className="text-xs text-muted-foreground whitespace-pre-line leading-relaxed">
                {aiResponse.detailed_answer}
              </div>

              {/* Facts vs Predictions breakdown */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                <div className="p-3 rounded-lg bg-emerald-50/20 dark:bg-emerald-950/10 border border-emerald-500/20 space-y-1.5">
                  <h5 className="font-bold text-[11px] text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
                    Verified Actual Financial Facts:
                  </h5>
                  <ul className="list-disc list-inside text-[11px] text-muted-foreground space-y-1">
                    {aiResponse.facts.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-3 rounded-lg bg-cyan-50/20 dark:bg-cyan-950/10 border border-cyan-500/20 space-y-1.5">
                  <h5 className="font-bold text-[11px] text-cyan-600 dark:text-cyan-400 uppercase tracking-wider">
                    Forward-Looking Forecast Projections:
                  </h5>
                  <ul className="list-disc list-inside text-[11px] text-muted-foreground space-y-1">
                    {aiResponse.predictions.map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Citations */}
              {aiResponse.citations && aiResponse.citations.length > 0 && (
                <div className="pt-2">
                  <h5 className="font-semibold text-xs text-foreground mb-2">
                    Referenced Source Records:
                  </h5>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {aiResponse.citations.map((c, i) => (
                      <div
                        key={i}
                        className="p-2.5 rounded-lg bg-muted/40 border border-border/50 text-[11px] flex justify-between items-center"
                      >
                        <div>
                          <span className="font-mono font-semibold text-foreground">{c.reference}</span>
                          <p className="text-muted-foreground text-[10px] truncate max-w-[200px]">
                            {c.description}
                          </p>
                        </div>
                        <span className="font-mono font-bold text-foreground">
                          {formatCurrency(c.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
