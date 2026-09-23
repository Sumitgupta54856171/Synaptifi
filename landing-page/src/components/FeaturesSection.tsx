'use client'

import React from 'react'
import {
  GitFork,
  ShieldCheck,
  ClockAlert,
  SearchCode,
  ScanEye,
  Workflow,
  Cpu,
  Database,
  Lock,
} from 'lucide-react'

export default function FeaturesSection() {
  const features = [
    {
      icon: GitFork,
      title: 'Autonomous Multi-Split Reconciler',
      badge: 'PROPRIETARY ALGORITHM',
      color: 'text-purple-400 border-purple-500/30 bg-purple-500/10',
      description:
        'Resolves complex 1-to-N batch wire allocations. Intelligently clusters sub-transactions and solves subset-sum permutations to match multiple invoices against consolidated bank transfers with zero manual intervention.',
    },
    {
      icon: ShieldCheck,
      title: 'Zero-Trust Multi-Tenant Isolation',
      badge: 'SECURITY PERIMETER',
      color: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10',
      description:
        'Guarantees 100% cryptographic data segregation across email tenant boundaries. Every invoice, ledger record, vector search query, and escalation alert is strictly scoped to authenticated user identities.',
    },
    {
      icon: ClockAlert,
      title: 'Self-Healing 48H Escalation Alerts',
      badge: 'AUTONOMOUS WORKFLOW',
      color: 'text-amber-400 border-amber-500/30 bg-amber-500/10',
      description:
        'Unresolved invoice variances automatically trigger AI-generated clarification drafts to vendors. If untouched for 48 hours, the system auto-escalates with attached CSV audit reports and real-time reminders.',
    },
    {
      icon: ScanEye,
      title: 'Neural Vision & OCR Extractor',
      badge: 'COGNITIVE ENGINE',
      color: 'text-indigo-400 border-indigo-500/30 bg-indigo-500/10',
      description:
        'Zero-template multi-modal document extraction. Handles scanned receipts, multi-page PDFs, rotated scans, and unstructured Excel bank statements with automated vendor normalization and line-item extraction.',
    },
    {
      icon: SearchCode,
      title: 'Conversational CFO AI Agent',
      badge: 'NATURAL LANGUAGE',
      color: 'text-blue-400 border-blue-500/30 bg-blue-500/10',
      description:
        'Ask questions in plain English: &quot;Find all unpaid AWS invoices over $10,000 with due date past 30 days.&quot; The agent executes semantic searches, computes aggregates, and generates executive summaries in seconds.',
    },
    {
      icon: Workflow,
      title: 'Distributed Celery Task Fabric',
      badge: 'FAULT TOLERANT',
      color: 'text-rose-400 border-rose-500/30 bg-rose-500/10',
      description:
        'High-concurrency background job processing powered by Redis and Celery. Features self-healing fallback workers, automatic task retry backoffs, and real-time WebSocket status notifications.',
    },
  ]

  return (
    <section id="features" className="py-20 md:py-28 relative bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4 mb-16">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-mono shadow-xs">
            <Cpu className="h-3.5 w-3.5 text-indigo-600" />
            <span>ENTERPRISE ARCHITECTURE</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 tracking-tight">
            Engineered for Modern Corporate Treasury
          </h2>
          <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
            Every module in SynaptiFi was purpose-built to replace tedious manual bookkeeping with
            autonomous, mathematically proven intelligence.
          </p>
        </div>

        {/* Feature Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((feat, idx) => {
            const Icon = feat.icon
            return (
              <div
                key={idx}
                className="group relative p-7 rounded-3xl bg-slate-50/70 hover:bg-white border border-slate-200/90 hover:border-indigo-300 hover:shadow-lg transition-all duration-300 flex flex-col justify-between"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className={`p-3 rounded-2xl border ${feat.color}`}>
                      <Icon className="h-6 w-6" />
                    </div>
                    <span className="text-[10px] font-mono tracking-wider text-slate-400">
                      {feat.badge}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
                    {feat.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{feat.description}</p>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-200/80 flex items-center justify-between text-[11px] font-mono text-slate-400">
                  <span>SUBSYSTEM: READY</span>
                  <span className="text-emerald-600 font-bold">STATUS: ACTIVE</span>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
