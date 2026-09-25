import { useState } from 'react'
import {
  History,
  Download,
  RefreshCw,
  FileText,
  Calendar,
  Receipt,
  Check,
  Copy,
} from 'lucide-react'
import type { SubscriptionHistoryItem } from '../../types'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { toast } from 'sonner'

interface BillingHistoryTableProps {
  history: SubscriptionHistoryItem[]
  loading: boolean
  currentPlanName: string
  onSelectReceipt: (item: SubscriptionHistoryItem) => void
  onRefresh: () => void
}

export function BillingHistoryTable({
  history,
  loading,
  currentPlanName,
  onSelectReceipt,
  onRefresh,
}: BillingHistoryTableProps) {
  const [copiedRef, setCopiedRef] = useState<string | null>(null)

  const copyPaymentRef = (ref: string) => {
    navigator.clipboard.writeText(ref)
    setCopiedRef(ref)
    toast.success('Reference copied to clipboard')
    setTimeout(() => setCopiedRef(null), 2000)
  }

  const handleExportCSV = () => {
    if (!history.length) {
      toast.info('No subscription history records to export')
      return
    }
    const headers = [
      'Cycle ID',
      'Plan Name',
      'Amount (USD)',
      'Amount (INR)',
      'Status',
      'Processed Invoices',
      'Quota Limit',
      'Cycle Start',
      'Cycle End',
      'Payment Reference',
      'Payment Method',
    ]
    const rows = history.map((item) => [
      item.id,
      item.plan_name,
      `$${item.amount_usd}`,
      `₹${item.amount_inr}`,
      item.status.toUpperCase(),
      item.invoices_processed_count,
      item.invoices_limit,
      item.billing_cycle_start ? new Date(item.billing_cycle_start).toLocaleDateString() : 'N/A',
      item.billing_cycle_end ? new Date(item.billing_cycle_end).toLocaleDateString() : 'N/A',
      item.payment_reference,
      item.payment_method,
    ])
    const csvContent = [headers.join(','), ...rows.map((r) => r.map((cell) => `"${cell}"`).join(','))].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', `synaptifi_subscription_history_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    toast.success('Subscription History Exported', {
      description: `${history.length} billing records downloaded.`,
    })
  }

  return (
    <div className="mt-12 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/40 p-6 space-y-6 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-zinc-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-xl bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <History className="h-4 w-4" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Subscription &amp; Billing History
            </h3>
            <Badge variant="outline" className="text-[10px] font-mono">
              {history.length} {history.length === 1 ? 'Cycle' : 'Cycles'} Recorded
            </Badge>
          </div>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
            Audit trail of active and historic billing cycles, invoice quotas, payment references, and tax receipts.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCSV}
            disabled={!history.length}
            className="h-8 text-xs gap-1.5 border-slate-200 dark:border-zinc-700"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Export CSV</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={onRefresh}
            className="h-8 text-xs gap-1.5 border-slate-200 dark:border-zinc-700"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
        </div>
      </div>

      {/* Mini KPI Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-800/40 border border-slate-100 dark:border-zinc-800">
          <p className="text-[10px] font-mono text-slate-400 dark:text-zinc-400">TOTAL CYCLES</p>
          <p className="text-lg font-extrabold text-slate-900 dark:text-white mt-0.5">
            {history.length}
          </p>
          <p className="text-[10px] text-slate-500">Continuous tracking</p>
        </div>

        <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-800/40 border border-slate-100 dark:border-zinc-800">
          <p className="text-[10px] font-mono text-slate-400 dark:text-zinc-400">INVOICES PROCESSED</p>
          <p className="text-lg font-extrabold text-indigo-600 dark:text-indigo-400 mt-0.5">
            {history.reduce((acc, curr) => acc + (curr.invoices_processed_count || 0), 0)}
          </p>
          <p className="text-[10px] text-slate-500">Across all cycles</p>
        </div>

        <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-800/40 border border-slate-100 dark:border-zinc-800">
          <p className="text-[10px] font-mono text-slate-400 dark:text-zinc-400">CURRENT TIER</p>
          <p className="text-lg font-extrabold text-slate-900 dark:text-white mt-0.5 capitalize">
            {currentPlanName || 'Free Trial'}
          </p>
          <p className="text-[10px] text-emerald-600 font-semibold">Active &amp; verified</p>
        </div>

        <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-800/40 border border-slate-100 dark:border-zinc-800">
          <p className="text-[10px] font-mono text-slate-400 dark:text-zinc-400">PAYMENT GATEWAY</p>
          <p className="text-lg font-extrabold text-slate-900 dark:text-white mt-0.5">
            Razorpay / Stripe
          </p>
          <p className="text-[10px] text-slate-500">HMAC-SHA256 verified</p>
        </div>
      </div>

      {/* History Records Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-zinc-800">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800/60 text-slate-500 dark:text-zinc-400 font-mono uppercase text-[10.5px]">
              <th className="py-3 px-4">Billing Period</th>
              <th className="py-3 px-4">Subscription Plan</th>
              <th className="py-3 px-4">Amount</th>
              <th className="py-3 px-4">Usage &amp; Invoices</th>
              <th className="py-3 px-4">Reference &amp; Method</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Receipt / Tax Invoice</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/60 bg-white dark:bg-zinc-900/30">
            {loading ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-slate-400 dark:text-zinc-500">
                  <RefreshCw className="h-5 w-5 animate-spin mx-auto mb-2 text-indigo-500" />
                  <span>Loading subscription history records...</span>
                </td>
              </tr>
            ) : history.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-slate-400 dark:text-zinc-500 space-y-1">
                  <FileText className="h-6 w-6 mx-auto text-slate-300 dark:text-zinc-600 mb-1" />
                  <p className="font-semibold text-slate-700 dark:text-zinc-300">
                    No past subscription cycles recorded yet
                  </p>
                  <p className="text-[11px]">
                    Your active cycle and subscription changes will be cataloged here automatically.
                  </p>
                </td>
              </tr>
            ) : (
              history.map((item) => {
                const isActive = item.status === 'active' || item.status === 'trialing'
                const usagePct =
                  item.invoices_limit > 0
                    ? Math.min(100, Math.round((item.invoices_processed_count / item.invoices_limit) * 100))
                    : 0

                return (
                  <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition-colors">
                    {/* Period */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5 font-medium text-slate-800 dark:text-zinc-200">
                        <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span>
                          {item.billing_cycle_start
                            ? new Date(item.billing_cycle_start).toLocaleDateString(undefined, {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                              })
                            : 'N/A'}
                        </span>
                        <span className="text-slate-400">→</span>
                        <span>
                          {item.billing_cycle_end
                            ? new Date(item.billing_cycle_end).toLocaleDateString(undefined, {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                              })
                            : 'N/A'}
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-400 block mt-0.5">
                        Created: {new Date(item.created_at).toLocaleDateString()}
                      </span>
                    </td>

                    {/* Plan */}
                    <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                      <Badge
                        variant="outline"
                        className={
                          item.plan_id === 'enterprise'
                            ? 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300'
                            : item.plan_id === 'pro'
                            ? 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300'
                            : item.plan_id === 'starter'
                            ? 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300'
                            : 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-zinc-800 dark:text-zinc-300'
                        }
                      >
                        {item.plan_name}
                      </Badge>
                    </td>

                    {/* Amount */}
                    <td className="py-3 px-4">
                      <span className="font-extrabold text-slate-900 dark:text-white">
                        ${item.amount_usd.toFixed(2)}
                      </span>
                      {item.amount_inr > 0 && (
                        <span className="text-[10px] text-slate-400 block mt-0.5">
                          (₹{item.amount_inr.toLocaleString()} INR)
                        </span>
                      )}
                    </td>

                    {/* Usage */}
                    <td className="py-3 px-4 min-w-[140px]">
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span className="font-medium text-slate-700 dark:text-zinc-300">
                          {item.invoices_processed_count} / {item.invoices_limit}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400">{usagePct}%</span>
                      </div>
                      <div className="w-full bg-slate-100 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            usagePct >= 90
                              ? 'bg-rose-500'
                              : usagePct >= 70
                              ? 'bg-amber-500'
                              : 'bg-indigo-600 dark:bg-indigo-500'
                          }`}
                          style={{ width: `${usagePct}%` }}
                        />
                      </div>
                    </td>

                    {/* Reference & Method */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[11px] text-slate-600 dark:text-zinc-300 truncate max-w-[130px]">
                          {item.payment_reference}
                        </span>
                        <button
                          onClick={() => copyPaymentRef(item.payment_reference)}
                          className="p-1 rounded hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-400 hover:text-slate-600 transition-colors"
                          title="Copy Payment Reference"
                        >
                          {copiedRef === item.payment_reference ? (
                            <Check className="h-3 w-3 text-emerald-600" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </button>
                      </div>
                      <span className="text-[10px] text-slate-400 block mt-0.5">
                        {item.payment_method}
                      </span>
                    </td>

                    {/* Status */}
                    <td className="py-3 px-4">
                      <Badge
                        variant="outline"
                        className={
                          isActive
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 gap-1'
                            : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-zinc-800 dark:text-zinc-400'
                        }
                      >
                        {isActive && <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />}
                        <span className="capitalize">{item.status}</span>
                      </Badge>
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-4 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onSelectReceipt(item)}
                        className="h-7 text-xs font-semibold gap-1.5 text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                      >
                        <Receipt className="h-3.5 w-3.5" />
                        <span>View Receipt</span>
                      </Button>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
