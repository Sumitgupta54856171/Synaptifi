import { LifeBuoy, ArrowRight, Clock, ShieldCheck, Mail, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

export function SupportContactCard() {
  return (
    <Card className="border-border shadow-xs bg-linear-to-br from-indigo-50/50 via-background to-purple-50/30 dark:from-indigo-950/20 dark:via-background dark:to-purple-950/20">
      <CardHeader className="p-5 sm:p-6 border-b">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Badge variant="outline" className="bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800 text-[10px]">
                <Sparkles className="h-3 w-3 mr-1 text-indigo-500" />
                DEDICATED CUSTOMER DESK
              </Badge>
              <Badge variant="secondary" className="text-[10px] gap-1">
                <Clock className="h-3 w-3 text-emerald-500" />
                24 - 48h SLA
              </Badge>
            </div>
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <LifeBuoy className="h-4 w-4 text-indigo-600" />
              <span>Need Additional Assistance with Your Invoices or Matching?</span>
            </CardTitle>
            <CardDescription className="text-xs mt-1">
              Our embedded AI Support Specialist and finance operations team are available to help resolve complex discrepancies.
            </CardDescription>
          </div>

          <Link
            to="/support"
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs shrink-0 transition-colors"
          >
            <span>Open Support Desk</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </CardHeader>

      <CardContent className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
        <div className="p-3.5 rounded-xl border border-border/70 bg-card/60 space-y-1.5">
          <div className="font-semibold text-foreground flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <span>Guaranteed Review SLA</span>
          </div>
          <p className="text-muted-foreground text-[11px] leading-relaxed">
            Every support ticket opened in the Helpdesk has a guaranteed 24 to 48-hour resolution deadline tracked by automated SLA monitors.
          </p>
        </div>

        <div className="p-3.5 rounded-xl border border-border/70 bg-card/60 space-y-1.5">
          <div className="font-semibold text-foreground flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <span>AI Troubleshooting</span>
          </div>
          <p className="text-muted-foreground text-[11px] leading-relaxed">
            Ask our dedicated support agent why an invoice was routed to exception review or how the 5-layer fee protocol calculated a deduction.
          </p>
        </div>

        <div className="p-3.5 rounded-xl border border-border/70 bg-card/60 space-y-1.5">
          <div className="font-semibold text-foreground flex items-center gap-2">
            <Mail className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <span>Vendor Inquiries</span>
          </div>
          <p className="text-muted-foreground text-[11px] leading-relaxed">
            Need to contact a vendor about a short payment? You can generate and send official plain-text inquiry notices directly from Exception Review.
          </p>
        </div>
      </CardContent>
    </Card>
  )
}
