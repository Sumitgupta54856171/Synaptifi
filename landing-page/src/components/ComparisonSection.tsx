'use client'

import React from 'react'
import { Check, X, Minus, Sparkles } from 'lucide-react'

export default function ComparisonSection() {
  const comparisons = [
    {
      feature: 'Multi-To-One Batch Split Reconciliations',
      traditional: 'Impossible without manual Excel formulas',
      legacyErp: 'Requires custom scripted ABAP/SQL plugins',
      synaptifi: 'Autonomous subset-sum neural solver (Up to 20 sub-txns)',
    },
    {
      feature: 'Document Extraction & OCR',
      traditional: 'Manual data entry by clerks',
      legacyErp: 'Rigid static OCR templates that break on changes',
      synaptifi: 'Zero-template multi-modal LLM & Vision OCR',
    },
    {
      feature: 'Exception & Discrepancy Handling',
      traditional: 'Manual email threads and sticky notes',
      legacyErp: 'Silent backlog queues until month-end close',
      synaptifi: 'Auto-drafted vendor emails & 48H escalation timers',
    },
    {
      feature: 'Data Security & Tenant Isolation',
      traditional: 'Unprotected shared spreadsheets',
      legacyErp: 'Complex ERP role hierarchies with leakage risk',
      synaptifi: 'Cryptographic User ID perimeter & Zero-leakage policy',
    },
    {
      feature: 'Search & Reporting Query Engine',
      traditional: 'Filter rows in Excel or Access',
      legacyErp: 'Slow SQL queries & crystal report generators',
      synaptifi: 'Natural language conversational CFO AI agent',
    },
    {
      feature: 'Reconciliation Cycle Time',
      traditional: '2 to 3 weeks for monthly close',
      legacyErp: '3 to 5 days batch lag',
      synaptifi: '180ms continuous real-time streaming settlement',
    },
  ]

  return (
    <section className="py-20 md:py-28 relative bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto space-y-4 mb-16">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-mono shadow-xs">
            <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
            <span>THE ARCHITECTURAL DIFFERENCE</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 tracking-tight">
            Why Legacy ERPs Can&apos;t Compete
          </h2>
          <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
            Compare manual workflows and rule-based ERP systems with SynaptiFi&apos;s autonomous AI
            reconciliation architecture.
          </p>
        </div>

        {/* Comparison Table */}
        <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-mono uppercase">
                <th className="py-4 px-6 text-slate-600">Capability</th>
                <th className="py-4 px-6 text-slate-600">Manual Operations</th>
                <th className="py-4 px-6 text-slate-600">Legacy ERP (SAP / NetSuite)</th>
                <th className="py-4 px-6 text-indigo-700 bg-indigo-50/70 border-l border-r border-indigo-200 font-bold">
                  SynaptiFi Finance
                </th>
              </tr>
            </thead>
            <tbody className="text-xs divide-y divide-slate-100 bg-white">
              {comparisons.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50/60 transition-colors">
                  <td className="py-4 px-6 font-semibold text-slate-900 max-w-[200px]">
                    {row.feature}
                  </td>
                  <td className="py-4 px-6 text-slate-500 flex-1">
                    <div className="flex items-start gap-2">
                      <X className="h-4 w-4 text-rose-500 shrink-0 mt-0.5" />
                      <span>{row.traditional}</span>
                    </div>
                  </td>
                  <td className="py-4 px-6 text-slate-500">
                    <div className="flex items-start gap-2">
                      <Minus className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                      <span>{row.legacyErp}</span>
                    </div>
                  </td>
                  <td className="py-4 px-6 text-slate-900 font-medium bg-indigo-50/30 border-l border-r border-indigo-100">
                    <div className="flex items-start gap-2 text-indigo-950 font-semibold">
                      <Check className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{row.synaptifi}</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
