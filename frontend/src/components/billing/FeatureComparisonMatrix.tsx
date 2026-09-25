import { Check, XCircle } from 'lucide-react'

export function FeatureComparisonMatrix() {
  return (
    <div className="mt-12 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/40 p-6 overflow-x-auto">
      <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">
        Detailed Feature Comparison
      </h3>
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="border-b border-slate-200 dark:border-zinc-800 text-slate-500 dark:text-zinc-400">
            <th className="py-3 px-4 font-semibold">Capability</th>
            <th className="py-3 px-4 font-semibold text-center">3-Day Free Trial</th>
            <th className="py-3 px-4 font-semibold text-center">Starter ($15)</th>
            <th className="py-3 px-4 font-semibold text-center text-indigo-600 dark:text-indigo-400 font-bold">
              Pro ($49)
            </th>
            <th className="py-3 px-4 font-semibold text-center">Enterprise ($199)</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/60">
          <tr>
            <td className="py-3 px-4 font-medium text-slate-800 dark:text-zinc-200">Invoice Limit</td>
            <td className="py-3 px-4 text-center">50 (Total)</td>
            <td className="py-3 px-4 text-center">100 / mo</td>
            <td className="py-3 px-4 text-center font-bold text-indigo-500">500 / mo</td>
            <td className="py-3 px-4 text-center">5,000 / mo</td>
          </tr>
          <tr>
            <td className="py-3 px-4 font-medium text-slate-800 dark:text-zinc-200">
              Autonomous AI Reconciliation
            </td>
            <td className="py-3 px-4 text-center">
              <Check className="h-4 w-4 text-emerald-500 mx-auto" />
            </td>
            <td className="py-3 px-4 text-center">
              <Check className="h-4 w-4 text-emerald-500 mx-auto" />
            </td>
            <td className="py-3 px-4 text-center">
              <Check className="h-4 w-4 text-emerald-500 mx-auto" />
            </td>
            <td className="py-3 px-4 text-center">
              <Check className="h-4 w-4 text-emerald-500 mx-auto" />
            </td>
          </tr>
          <tr>
            <td className="py-3 px-4 font-medium text-slate-800 dark:text-zinc-200">
              AI Duplicate Match Detection
            </td>
            <td className="py-3 px-4 text-center">
              <XCircle className="h-4 w-4 text-slate-300 dark:text-zinc-600 mx-auto" />
            </td>
            <td className="py-3 px-4 text-center">
              <XCircle className="h-4 w-4 text-slate-300 dark:text-zinc-600 mx-auto" />
            </td>
            <td className="py-3 px-4 text-center">
              <Check className="h-4 w-4 text-emerald-500 mx-auto" />
            </td>
            <td className="py-3 px-4 text-center">
              <Check className="h-4 w-4 text-emerald-500 mx-auto" />
            </td>
          </tr>
          <tr>
            <td className="py-3 px-4 font-medium text-slate-800 dark:text-zinc-200">
              AI Split Reconciliation &amp; File Merge
            </td>
            <td className="py-3 px-4 text-center">
              <XCircle className="h-4 w-4 text-slate-300 dark:text-zinc-600 mx-auto" />
            </td>
            <td className="py-3 px-4 text-center">
              <XCircle className="h-4 w-4 text-slate-300 dark:text-zinc-600 mx-auto" />
            </td>
            <td className="py-3 px-4 text-center">
              <Check className="h-4 w-4 text-emerald-500 mx-auto" />
            </td>
            <td className="py-3 px-4 text-center">
              <Check className="h-4 w-4 text-emerald-500 mx-auto" />
            </td>
          </tr>
          <tr>
            <td className="py-3 px-4 font-medium text-slate-800 dark:text-zinc-200">
              48h Alert Center &amp; Reminders
            </td>
            <td className="py-3 px-4 text-center">
              <XCircle className="h-4 w-4 text-slate-300 dark:text-zinc-600 mx-auto" />
            </td>
            <td className="py-3 px-4 text-center">
              <Check className="h-4 w-4 text-emerald-500 mx-auto" />
            </td>
            <td className="py-3 px-4 text-center">
              <Check className="h-4 w-4 text-emerald-500 mx-auto" />
            </td>
            <td className="py-3 px-4 text-center">
              <Check className="h-4 w-4 text-emerald-500 mx-auto" />
            </td>
          </tr>
          <tr>
            <td className="py-3 px-4 font-medium text-slate-800 dark:text-zinc-200">
              Automated Vendor Email Service
            </td>
            <td className="py-3 px-4 text-center">
              <XCircle className="h-4 w-4 text-slate-300 dark:text-zinc-600 mx-auto" />
            </td>
            <td className="py-3 px-4 text-center">
              <Check className="h-4 w-4 text-emerald-500 mx-auto" />
            </td>
            <td className="py-3 px-4 text-center">
              <Check className="h-4 w-4 text-emerald-500 mx-auto" />
            </td>
            <td className="py-3 px-4 text-center">
              <Check className="h-4 w-4 text-emerald-500 mx-auto" />
            </td>
          </tr>
          <tr>
            <td className="py-3 px-4 font-medium text-slate-800 dark:text-zinc-200">
              Continuous Auto-Ingestion
            </td>
            <td className="py-3 px-4 text-center">
              <XCircle className="h-4 w-4 text-slate-300 dark:text-zinc-600 mx-auto" />
            </td>
            <td className="py-3 px-4 text-center">
              <XCircle className="h-4 w-4 text-slate-300 dark:text-zinc-600 mx-auto" />
            </td>
            <td className="py-3 px-4 text-center">
              <XCircle className="h-4 w-4 text-slate-300 dark:text-zinc-600 mx-auto" />
            </td>
            <td className="py-3 px-4 text-center">
              <Check className="h-4 w-4 text-emerald-500 mx-auto" />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  )
}
