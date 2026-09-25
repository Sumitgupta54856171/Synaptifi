import type { FraudEvaluatedInvoice } from '../../types'

interface FraudStatusBadgeProps {
  invoice: FraudEvaluatedInvoice
}

export function FraudStatusBadge({ invoice }: FraudStatusBadgeProps) {
  if (invoice.status === 'quarantined') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-100 dark:bg-rose-950/80 text-rose-800 dark:text-rose-200 border border-rose-300 dark:border-rose-800">
        <span className="w-1.5 h-1.5 rounded-full bg-rose-600 animate-pulse" />
        🚨 Quarantined (Payment Blocked)
      </span>
    )
  }
  if (invoice.status === 'flagged_spoofed_sender') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-800">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-600" />
        🟠 Spoofed Sender
      </span>
    )
  }
  if (invoice.status === 'flagged_ghost_vendor') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-yellow-100 dark:bg-yellow-950/80 text-yellow-800 dark:text-yellow-200 border border-yellow-300 dark:border-yellow-800">
        <span className="w-1.5 h-1.5 rounded-full bg-yellow-600" />
        🟡 Ghost Vendor / Shell
      </span>
    )
  }
  if (invoice.status === 'flagged_anomaly') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-purple-100 dark:bg-purple-950/80 text-purple-800 dark:text-purple-200 border border-purple-300 dark:border-purple-800">
        <span className="w-1.5 h-1.5 rounded-full bg-purple-600" />
        🟣 Volume Anomaly
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-800">
      <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
      🟢 Verified Clean
    </span>
  )
}
