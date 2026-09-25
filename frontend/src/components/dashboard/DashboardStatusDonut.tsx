import React from 'react'
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card'
import {
  PieChart,
  Pie,
  Cell,
} from 'recharts'
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import { TrendingUp } from 'lucide-react'

const STATUS_COLORS: Record<string, string> = {
  paid: '#10b981',
  pending: '#f59e0b',
  exception_human_review: '#f43f5e',
  rejected: '#64748b',
}

const statusPieConfig = {
  paid: {
    label: 'Paid',
    color: STATUS_COLORS.paid,
  },
  pending: {
    label: 'Pending',
    color: STATUS_COLORS.pending,
  },
  exception_human_review: {
    label: 'Review Needed',
    color: STATUS_COLORS.exception_human_review,
  },
  rejected: {
    label: 'Rejected',
    color: STATUS_COLORS.rejected,
  },
} satisfies ChartConfig

interface DashboardStatusDonutProps {
  totalInvoices: number
  statusPieData: Array<{
    key: string
    name: string
    value: number
    color: string
  }>
  paidInvoices: number
  pendingInvoices: number
  exceptionInvoices: number
  rejectedInvoices: number
  selectedStatus: string | null
  onSelectStatus: (status: string | null) => void
}

export const DashboardStatusDonut: React.FC<DashboardStatusDonutProps> = ({
  totalInvoices,
  statusPieData,
  paidInvoices,
  pendingInvoices,
  exceptionInvoices,
  rejectedInvoices,
  selectedStatus,
  onSelectStatus,
}) => {
  return (
    <Card className="shadow-xs border-border/80 bg-card text-card-foreground flex flex-col">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-bold flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            Invoice Status Distribution
          </CardTitle>
          {selectedStatus && (
            <button
              type="button"
              onClick={() => onSelectStatus(null)}
              className="text-[11px] text-muted-foreground hover:text-foreground font-medium underline cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
        <CardDescription className="text-xs">
          Autonomous matching & settlement health
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-2 flex-1 flex flex-col justify-between">
        {totalInvoices === 0 || statusPieData.length === 0 ? (
          <div className="h-[200px] w-full flex flex-col items-center justify-center">
            <div className="h-32 w-32 rounded-full border-4 border-dashed border-border/60 flex flex-col items-center justify-center text-center p-2 bg-muted/10">
              <span className="text-2xl font-extrabold text-muted-foreground">0</span>
              <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">No Data</span>
            </div>
            <p className="text-xs text-muted-foreground mt-3">No invoices recorded yet</p>
          </div>
        ) : (
          <div className="h-[200px] w-full relative flex items-center justify-center">
            <ChartContainer config={statusPieConfig} className="h-full w-full aspect-auto">
              <PieChart>
                <Pie
                  data={statusPieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={80}
                  paddingAngle={4}
                  dataKey="value"
                  nameKey="name"
                  onClick={(entry: any) => {
                    const clickedKey = entry?.key || entry?.payload?.key
                    if (clickedKey) {
                      onSelectStatus(selectedStatus === clickedKey ? null : clickedKey)
                    }
                  }}
                  className="cursor-pointer"
                >
                  {statusPieData.map((entry) => (
                    <Cell
                      key={`cell-${entry.key}`}
                      fill={entry.color}
                      stroke={selectedStatus === entry.key ? 'var(--foreground)' : 'transparent'}
                      strokeWidth={selectedStatus === entry.key ? 2.5 : 0}
                      className="cursor-pointer transition-all hover:opacity-85"
                    />
                  ))}
                </Pie>
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      formatter={(value, name) => (
                        <div className="flex items-center gap-1.5 font-medium">
                          <span>{name}:</span>
                          <span className="font-mono">{value} invoice(s)</span>
                        </div>
                      )}
                    />
                  }
                />
              </PieChart>
            </ChartContainer>

            {/* Center of Circle Display */}
            <div
              className="absolute inset-0 flex flex-col items-center justify-center cursor-pointer select-none"
              onClick={() => onSelectStatus(null)}
              title={selectedStatus ? 'Click to show total invoices' : 'Click slice or legend to view count'}
            >
              {selectedStatus === 'paid' ? (
                <>
                  <span className="text-2xl sm:text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
                    {paidInvoices}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    Paid
                  </span>
                  <span className="text-[8px] text-muted-foreground mt-0.5">Click to Reset</span>
                </>
              ) : selectedStatus === 'pending' ? (
                <>
                  <span className="text-2xl sm:text-3xl font-extrabold text-amber-600 dark:text-amber-400">
                    {pendingInvoices}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                    Pending
                  </span>
                  <span className="text-[8px] text-muted-foreground mt-0.5">Click to Reset</span>
                </>
              ) : selectedStatus === 'exception_human_review' ? (
                <>
                  <span className="text-2xl sm:text-3xl font-extrabold text-rose-600 dark:text-rose-400">
                    {exceptionInvoices}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                    Exceptions
                  </span>
                  <span className="text-[8px] text-muted-foreground mt-0.5">Click to Reset</span>
                </>
              ) : selectedStatus === 'rejected' ? (
                <>
                  <span className="text-2xl sm:text-3xl font-extrabold text-slate-600 dark:text-slate-400">
                    {rejectedInvoices}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                    Rejected
                  </span>
                  <span className="text-[8px] text-muted-foreground mt-0.5">Click to Reset</span>
                </>
              ) : (
                <>
                  <span className="text-2xl sm:text-3xl font-extrabold text-foreground">
                    {totalInvoices}
                  </span>
                  <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">
                    {totalInvoices === 1 ? 'Invoice' : 'Invoices'}
                  </span>
                  {totalInvoices > 0 && (
                    <span className="text-[8px] text-muted-foreground/70 mt-0.5">Click slice</span>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {/* Interactive Legend badges */}
        <div className="grid grid-cols-2 gap-2 pt-3 border-t border-border/50 text-xs">
          <button
            type="button"
            onClick={() => onSelectStatus(selectedStatus === 'paid' ? null : 'paid')}
            className={`flex items-center gap-1.5 p-1.5 rounded-lg text-left transition-all cursor-pointer ${
              selectedStatus === 'paid'
                ? 'bg-emerald-500/15 ring-1 ring-emerald-500/40 text-foreground font-semibold'
                : 'hover:bg-muted/60 text-muted-foreground'
            }`}
            title="Click to view Paid invoices inside circle"
          >
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 shrink-0" />
            <span className="truncate">Paid ({paidInvoices})</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectStatus(selectedStatus === 'pending' ? null : 'pending')}
            className={`flex items-center gap-1.5 p-1.5 rounded-lg text-left transition-all cursor-pointer ${
              selectedStatus === 'pending'
                ? 'bg-amber-500/15 ring-1 ring-amber-500/40 text-foreground font-semibold'
                : 'hover:bg-muted/60 text-muted-foreground'
            }`}
            title="Click to view Pending invoices inside circle"
          >
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500 shrink-0" />
            <span className="truncate">Pending ({pendingInvoices})</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectStatus(selectedStatus === 'exception_human_review' ? null : 'exception_human_review')}
            className={`flex items-center gap-1.5 p-1.5 rounded-lg text-left transition-all cursor-pointer ${
              selectedStatus === 'exception_human_review'
                ? 'bg-rose-500/15 ring-1 ring-rose-500/40 text-foreground font-semibold'
                : 'hover:bg-muted/60 text-muted-foreground'
            }`}
            title="Click to view Exceptions inside circle"
          >
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500 shrink-0" />
            <span className="truncate">Exceptions ({exceptionInvoices})</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectStatus(selectedStatus === 'rejected' ? null : 'rejected')}
            className={`flex items-center gap-1.5 p-1.5 rounded-lg text-left transition-all cursor-pointer ${
              selectedStatus === 'rejected'
                ? 'bg-slate-500/15 ring-1 ring-slate-500/40 text-foreground font-semibold'
                : 'hover:bg-muted/60 text-muted-foreground'
            }`}
            title="Click to view Rejected invoices inside circle"
          >
            <span className="h-2.5 w-2.5 rounded-full bg-slate-500 shrink-0" />
            <span className="truncate">Rejected ({rejectedInvoices})</span>
          </button>
        </div>
      </CardContent>
    </Card>
  )
}
