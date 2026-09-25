import React from 'react'
import { Sparkles } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

export const TaxAiRuleBanner: React.FC = () => {
  return (
    <Card className="border-indigo-500/20 bg-indigo-50/50 dark:bg-indigo-950/20 shadow-xs">
      <CardContent className="p-4 sm:p-5 flex items-start gap-3.5">
        <div className="p-2 rounded-lg bg-indigo-500/10 dark:bg-indigo-500/30 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5">
          <Sparkles className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
            Automated Subtotal Replacement Rule
            <Badge variant="secondary" className="text-xs bg-indigo-500/10 text-indigo-600 dark:text-indigo-300">
              AI Reconciliation Pre-Hook
            </Badge>
          </h4>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            When an invoice has tax applied (<code className="px-1 py-0.5 rounded bg-muted text-foreground font-mono text-xs">tax_applied = true</code>),
            the autonomous AI agent replaces the gross total amount with the <strong>Net Subtotal</strong> amount prior to bank ledger matching.
            This guarantees that net settlements, bank deposits, and payment term schedules match liabilities accurately without tax-withholding discrepancies.
          </p>
        </div>
      </CardContent>
    </Card>
  )
}
