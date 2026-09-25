import { FileText, Clock, CheckCircle2, AlertTriangle } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import type { Invoice } from '../../types'

interface InvoiceStatsCardsProps {
  invoices: Invoice[]
}

export function InvoiceStatsCards({ invoices }: InvoiceStatsCardsProps) {
  const total = invoices.length
  const pending = invoices.filter((i) => i.status === 'pending').length
  const paid = invoices.filter((i) => i.status === 'paid').length
  const exceptions = invoices.filter((i) => i.status === 'exception_human_review').length

  const stats = [
    {
      title: 'Total Invoices',
      value: total,
      desc: 'All recorded invoices',
      icon: FileText,
      color: 'text-foreground',
      bg: 'bg-muted/50',
    },
    {
      title: 'Pending',
      value: pending,
      desc: 'Awaiting ledger match',
      icon: Clock,
      color: 'text-amber-600 dark:text-amber-400',
      bg: 'bg-amber-500/10',
    },
    {
      title: 'Paid / Reconciled',
      value: paid,
      desc: 'Successfully matched',
      icon: CheckCircle2,
      color: 'text-emerald-600 dark:text-emerald-400',
      bg: 'bg-emerald-500/10',
    },
    {
      title: 'Exception Review',
      value: exceptions,
      desc: 'Requires CFO action',
      icon: AlertTriangle,
      color: 'text-rose-600 dark:text-rose-400',
      bg: 'bg-rose-500/10',
    },
  ]

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {stats.map((stat, idx) => {
        const Icon = stat.icon
        return (
          <Card key={idx} className="shadow-xs border-border">
            <CardContent className="p-4 sm:p-5 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-mono text-muted-foreground uppercase tracking-wider">
                  {stat.title}
                </p>
                <p className="text-xl sm:text-2xl font-black text-foreground mt-0.5">
                  {stat.value}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5">{stat.desc}</p>
              </div>
              <div className={`p-2.5 sm:p-3 rounded-xl ${stat.bg} ${stat.color}`}>
                <Icon className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
