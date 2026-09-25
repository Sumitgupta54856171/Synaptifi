import { Receipt, Download } from 'lucide-react'
import type { SubscriptionHistoryItem, BillingStatusResponse } from '../../types'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'

interface ReceiptModalProps {
  receipt: SubscriptionHistoryItem | null
  status: BillingStatusResponse | null
  onClose: () => void
}

export function ReceiptModal({ receipt, status, onClose }: ReceiptModalProps) {
  if (!receipt) return null

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-md p-6 bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 rounded-2xl space-y-5">
        <DialogHeader className="border-b border-slate-100 dark:border-zinc-800 pb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
                <Receipt className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold text-slate-900 dark:text-white">
                  Tax Invoice &amp; Payment Receipt
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 dark:text-zinc-400">
                  Official transaction record for enterprise tax compliance.
                </DialogDescription>
              </div>
            </div>
          </div>
        </DialogHeader>

        {/* Receipt Body */}
        <div className="space-y-4 text-xs">
          <div className="flex justify-between items-start p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200/80 dark:border-zinc-800">
            <div>
              <span className="text-[10px] font-mono text-slate-400 uppercase">ISSUER</span>
              <p className="font-bold text-slate-900 dark:text-white text-xs mt-0.5">
                SynaptiFi Technologies Inc.
              </p>
              <p className="text-[11px] text-slate-500">Autonomous Finance Operations</p>
            </div>
            <div className="text-right">
              <span className="text-[10px] font-mono text-slate-400 uppercase">RECEIPT NO</span>
              <p className="font-mono font-bold text-indigo-600 dark:text-indigo-400 text-xs mt-0.5">
                INV-SYN-{receipt.id.toString().padStart(5, '0')}
              </p>
              <p className="text-[11px] text-slate-500">
                {new Date(receipt.created_at).toLocaleDateString()}
              </p>
            </div>
          </div>

          {/* Billed To */}
          <div className="grid grid-cols-2 gap-3 p-3 rounded-xl border border-slate-100 dark:border-zinc-800">
            <div>
              <span className="text-[10px] font-mono text-slate-400">BILLED TO</span>
              <p className="font-semibold text-slate-800 dark:text-zinc-200 mt-0.5">
                {status?.full_name || 'Chief Financial Officer'}
              </p>
              <p className="text-[11px] text-slate-500">{status?.email}</p>
            </div>
            <div>
              <span className="text-[10px] font-mono text-slate-400">PAYMENT METHOD</span>
              <p className="font-semibold text-slate-800 dark:text-zinc-200 mt-0.5">
                {receipt.payment_method}
              </p>
              <p className="text-[10px] font-mono text-slate-500 truncate max-w-[150px]">
                {receipt.payment_reference}
              </p>
            </div>
          </div>

          {/* Itemized Table */}
          <div className="rounded-xl border border-slate-200 dark:border-zinc-800 overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-zinc-800/60 border-b border-slate-200 dark:border-zinc-800 text-[10px] font-mono uppercase text-slate-500">
                <tr>
                  <th className="py-2 px-3">Description</th>
                  <th className="py-2 px-3 text-right">Quota</th>
                  <th className="py-2 px-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/60">
                <tr>
                  <td className="py-2.5 px-3">
                    <p className="font-bold text-slate-800 dark:text-zinc-200">
                      SynaptiFi {receipt.plan_name} Plan
                    </p>
                    <p className="text-[10px] text-slate-400">
                      Period: {new Date(receipt.billing_cycle_start).toLocaleDateString()} -{' '}
                      {new Date(receipt.billing_cycle_end).toLocaleDateString()}
                    </p>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-slate-600 dark:text-zinc-300">
                    {receipt.invoices_limit} Invoices
                  </td>
                  <td className="py-2.5 px-3 text-right font-extrabold text-slate-900 dark:text-white">
                    ${receipt.amount_usd.toFixed(2)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Totals */}
          <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-zinc-800">
            <div className="flex justify-between text-xs text-slate-500">
              <span>Subtotal:</span>
              <span className="font-mono">${receipt.amount_usd.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-xs text-slate-500">
              <span>Tax / GST (0% Reverse Charge):</span>
              <span className="font-mono">$0.00</span>
            </div>
            <div className="flex justify-between text-sm font-extrabold text-slate-900 dark:text-white pt-1 border-t border-slate-200 dark:border-zinc-800">
              <span>Total Paid:</span>
              <span className="text-indigo-600 dark:text-indigo-400 font-mono">
                ${receipt.amount_usd.toFixed(2)} USD
                {receipt.amount_inr > 0 && ` (₹${receipt.amount_inr.toLocaleString()})`}
              </span>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-zinc-800">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              window.print()
            }}
            className="text-xs h-8 gap-1.5"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Print / Save PDF</span>
          </Button>
          <Button
            size="sm"
            onClick={onClose}
            className="text-xs h-8 bg-indigo-600 hover:bg-indigo-700 text-white"
          >
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
