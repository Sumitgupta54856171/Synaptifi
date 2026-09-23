'use client'

import React, { useState } from 'react'
import {
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Layers,
  ArrowRight,
  ShieldCheck,
  Mail,
  RefreshCw,
  SlidersHorizontal,
  Bot,
  Building2,
  Calendar,
  Check,
  X,
  Wrench,
  ExternalLink,
  Send,
  Loader2,
  Info,
} from 'lucide-react'

interface ScenarioItem {
  id: string
  name: string
  badge: string
  badgeColor: string
  description: string
  invoiceId: string
  invoiceNumber: string
  vendor: string
  vendorEmail: string
  amount: number
  bankTxn: string
  bankAmount: number
  dueDate: string
  initialStatus: 'pending' | 'flagged' | 'duplicate' | 'split'
  aiNote: string
  fullAiDiagnostic: string
  presetTag: string
  hasDuplicates?: boolean
}

export default function InteractiveSimulator() {
  const scenarios: ScenarioItem[] = [
    {
      id: 'exact',
      name: '1:1 Instant Auto-Match',
      badge: 'Zero-Drift Match',
      badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      description: 'Autonomous 1:1 match with 0 dollar variance. Resolves in 45ms and posts directly to ledger.',
      invoiceId: '442',
      invoiceNumber: 'INV-2024-9411',
      vendor: 'Snowflake Enterprise Data',
      vendorEmail: 'billing@snowflake.com',
      amount: 24500.0,
      bankTxn: 'TXN-88120 ($24,500.00)',
      bankAmount: 24500.0,
      dueDate: '2026-10-15',
      initialStatus: 'pending',
      aiNote: '100% Exact match on amount ($24,500.00) & reference in bank memo.',
      fullAiDiagnostic:
        'Autonomous AI 3-Way Match completed successfully. Invoice #INV-2024-9411 for $24,500.00 matched to bank transaction TXN-88120. Reference number and vendor TIN verified. Zero variance detected ($0.00). Ledger status: Auto-posted.',
      presetTag: 'Standard 1:1 Matching',
    },
    {
      id: 'split',
      name: 'Multi-Split Allocation',
      badge: 'Subset-Sum Permutation',
      badgeColor: 'bg-purple-50 text-purple-700 border-purple-200',
      description: 'Single invoice split across multiple milestone bank disbursements ($8,000 + $4,500 = $12,500).',
      invoiceId: '458',
      invoiceNumber: 'INV-2024-8801',
      vendor: 'AWS Cloud Infrastructure',
      vendorEmail: 'aws-receivables@amazon.com',
      amount: 12500.0,
      bankTxn: 'TXN-101 ($8,000.00) + TXN-102 ($4,500.00)',
      bankAmount: 12500.0,
      dueDate: '2026-10-20',
      initialStatus: 'split',
      aiNote: 'Split payment verified: 2 transactions ($8,000 + $4,500) match total $12,500.00.',
      fullAiDiagnostic:
        'Multi-Split Reconciliation Protocol: AWS invoice amount $12,500.00 was paid via 2 separate wire transfers (Milestone 1: $8,000.00, Milestone 2: $4,500.00). Permutation solver identified identical billing reference in both bank memos. Total reconciled: $12,500.00 (100%).',
      presetTag: 'Multi-Split Reconciler',
    },
    {
      id: 'shortfall',
      name: '5-Layer Fee Shortfall',
      badge: 'Banking Fee Discrepancy',
      badgeColor: 'bg-amber-50 text-amber-700 border-amber-200',
      description: 'Stripe invoice of $6,550 paid at $6,400 (-$150 gap). Layer 1 passed, Layer 2 exceeded limit.',
      invoiceId: '471',
      invoiceNumber: 'INV-2024-7712',
      vendor: 'Stripe Payments Processing',
      vendorEmail: 'invoices@stripe.com',
      amount: 6550.0,
      bankTxn: 'TXN-309 ($6,400.00)',
      bankAmount: 6400.0,
      dueDate: '2026-10-18',
      initialStatus: 'flagged',
      aiNote: 'Shortfall -$150.00 (2.29%). Layer 1 (<=5%) OK, but Layer 2 (>$100) requires CFO review.',
      fullAiDiagnostic:
        '5-Layer Fee Protocol Diagnostic:\n• Invoice Amount: $6,550.00 | Paid: $6,400.00 | Shortfall: -$150.00\n• Layer 1 (Shortfall %): 2.29% (Within 5.0% tolerance threshold) -> PASS\n• Layer 2 (Absolute Cap): $150.00 exceeds standard $100.00 fee limit -> EXCEPTION\n• Recommendation: Inquire with Stripe to verify payment processing fee or accept discrepancy.',
      presetTag: 'Stripe 2.5% / $100 Cap',
    },
    {
      id: 'duplicate',
      name: 'Duplicate Match Audit',
      badge: 'Critical Finding',
      badgeColor: 'bg-rose-50 text-rose-700 border-rose-200',
      description: 'Ledger ID 47 ($7,100) mapped to two distinct invoices (INV-446 & INV-496) causing a $7,100 gap.',
      invoiceId: '496',
      invoiceNumber: 'INV-2024-496',
      vendor: 'Global Logistics Hub',
      vendorEmail: 'accounts@globallogistics.com',
      amount: 7100.0,
      bankTxn: 'TXN-47 ($7,100.00) [Double-Mapped]',
      bankAmount: 7100.0,
      dueDate: '2026-10-22',
      initialStatus: 'duplicate',
      aiNote: 'Ledger TXN-47 mapped to both INV-446 and INV-496. $7,100 double-count shortfall detected!',
      fullAiDiagnostic:
        '🚨 Critical Integrity Audit: Bank Ledger Transaction #47 ($7,100.00) was erroneously paired with both Invoice #446 ($7,100.00) and Invoice #496 ($7,100.00). Total claimed payments: $14,200.00 vs actual bank disbursement: $7,100.00 ($7,100.00 discrepancy). Auto-Resolve will de-couple Invoice #496 and flag for missing bank transaction.',
      presetTag: 'Duplicate Shield Protocol',
      hasDuplicates: true,
    },
  ]

  const [activeScenarioId, setActiveScenarioId] = useState('shortfall')
  const [isReconciling, setIsReconciling] = useState(false)
  const [reconciledStatus, setReconciledStatus] = useState<Record<string, string>>({})
  const [activeToast, setActiveToast] = useState<string | null>(null)
  const [viewingDetail, setViewingDetail] = useState<ScenarioItem | null>(null)
  const [emailModalItem, setEmailModalItem] = useState<ScenarioItem | null>(null)
  const [isSendingEmail, setIsSendingEmail] = useState(false)
  const [duplicatesResolved, setDuplicatesResolved] = useState(false)

  const activeScenario = scenarios.find((s) => s.id === activeScenarioId) || scenarios[2]

  const handleRunReconciliation = () => {
    setIsReconciling(true)
    setTimeout(() => {
      setIsReconciling(false)
      if (activeScenario.id === 'exact') {
        setReconciledStatus((prev) => ({ ...prev, [activeScenario.id]: 'paid' }))
        showToast('Autonomous 1:1 Match Complete: Reconciled & posted to GL in 42ms!')
      } else if (activeScenario.id === 'split') {
        setReconciledStatus((prev) => ({ ...prev, [activeScenario.id]: 'paid' }))
        showToast('Multi-Split Permutation Solved: 2 bank transactions matched perfectly!')
      } else if (activeScenario.id === 'shortfall') {
        setReconciledStatus((prev) => ({ ...prev, [activeScenario.id]: 'flagged' }))
        showToast('5-Layer Check Complete: -$150.00 Fee Shortfall routed to CFO review queue.')
      } else if (activeScenario.id === 'duplicate') {
        setReconciledStatus((prev) => ({ ...prev, [activeScenario.id]: 'duplicate' }))
        showToast('Audit Finding: Duplicate match flagged on Ledger #47!')
      }
    }, 900)
  }

  const handleCfoAction = (action: 'approve' | 'reject') => {
    if (action === 'approve') {
      setReconciledStatus((prev) => ({ ...prev, [activeScenario.id]: 'approved' }))
      showToast(`Invoice #${activeScenario.invoiceNumber} approved by CFO with audit note.`)
    } else {
      setReconciledStatus((prev) => ({ ...prev, [activeScenario.id]: 'rejected' }))
      showToast(`Invoice #${activeScenario.invoiceNumber} rejected and returned to Accounts Payable.`)
    }
  }

  const handleAutoResolveDuplicates = () => {
    setDuplicatesResolved(true)
    setReconciledStatus((prev) => ({ ...prev, [activeScenario.id]: 'resolved' }))
    showToast('Duplicate Match Corrected: Ledger #47 unlinked from duplicate invoice. Audit verified!')
  }

  const handleSendVendorEmail = () => {
    setIsSendingEmail(true)
    setTimeout(() => {
      setIsSendingEmail(false)
      setEmailModalItem(null)
      setReconciledStatus((prev) => ({ ...prev, [activeScenario.id]: 'inquired' }))
      showToast(`Autonomous Clarification Email dispatched to ${activeScenario.vendorEmail}!`)
    }, 800)
  }

  const showToast = (msg: string) => {
    setActiveToast(msg)
    setTimeout(() => setActiveToast(null), 4000)
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount)
  }

  const currentStatus = reconciledStatus[activeScenario.id] || activeScenario.initialStatus

  return (
    <section id="simulator" className="py-20 md:py-28 bg-slate-50/70 border-t border-b border-slate-200 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-mono shadow-xs">
            <Bot className="h-3.5 w-3.5 text-indigo-600" />
            <span>AUTONOMOUS RECONCILIATION WORKBENCH</span>
          </div>

          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-slate-900 tracking-tight">
            Experience the Real Application UI Live
          </h2>

          <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
            See exactly how SynaptiFi Finance operates in production. Select an enterprise use case below to test
            straight-through 1:1 matching, split permutations, 5-layer fee checks, and 1-click vendor email inquiry.
          </p>
        </div>

        {/* Scenario Selector Tabs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {scenarios.map((sc) => {
            const isSelected = activeScenarioId === sc.id
            return (
              <button
                key={sc.id}
                onClick={() => {
                  setActiveScenarioId(sc.id)
                  setDuplicatesResolved(false)
                }}
                className={`text-left p-4 rounded-2xl border transition-all duration-200 flex flex-col justify-between ${
                  isSelected
                    ? 'bg-white border-indigo-500 shadow-md shadow-indigo-600/10 ring-2 ring-indigo-500/20'
                    : 'bg-white/80 border-slate-200 hover:border-slate-300 hover:bg-white shadow-xs'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1 mb-2">
                    <span className="text-xs font-bold text-slate-900 truncate">{sc.name}</span>
                    <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${sc.badgeColor}`}>
                      {sc.badge}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">{sc.description}</p>
                </div>
                <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-mono text-slate-400">
                  <span>{sc.invoiceNumber}</span>
                  <span className="font-semibold text-slate-700">{formatCurrency(sc.amount)}</span>
                </div>
              </button>
            )
          })}
        </div>

        {/* The Live Reconciliation Workbench Component (Matches ReconciliationPage.tsx) */}
        <div className="bg-white border border-slate-200 rounded-3xl shadow-xl p-5 sm:p-7 space-y-6">
          
          {/* Top Engine Trigger Banner */}
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/80 border border-slate-200/90 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-indigo-600 text-white shadow-md shadow-indigo-600/20 shrink-0">
                <Bot className="h-5 w-5" />
              </div>
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <h3 className="text-base sm:text-lg font-bold text-slate-900">
                    Autonomous AI Reconciliation Engine
                  </h3>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-indigo-100/70 text-indigo-700 border border-indigo-200 font-semibold">
                    Active Pipeline
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Autonomous 3-way matching protocol for invoices and bank transactions with 5-layer fee tolerance.
                </p>
              </div>
            </div>

            <button
              onClick={handleRunReconciliation}
              disabled={isReconciling}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs sm:text-sm shadow-md shadow-indigo-600/25 transition-all shrink-0 active:scale-95 disabled:opacity-60"
            >
              {isReconciling ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Evaluating 3-Way Match...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 text-amber-300" />
                  <span>Run AI Reconciliation</span>
                </>
              )}
            </button>
          </div>

          {/* AI Controls & 5-Layer Fee Protocol Bar */}
          <div className="p-3.5 rounded-xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-slate-700 font-semibold">
              <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
              <span>Active Rule:</span>
              <span className="font-mono text-indigo-700 font-bold bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                {activeScenario.presetTag}
              </span>
            </div>
            <div className="flex items-center gap-2 text-slate-500 text-[11px]">
              <span>Tolerances:</span>
              <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono">
                Shortfall % ≤ 5.0%
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono">
                Abs Limit ≤ $100.00
              </span>
            </div>
          </div>

          {/* Duplicate Match Alert Banner (When Duplicate Scenario is Active) */}
          {activeScenario.hasDuplicates && !duplicatesResolved && (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 space-y-2.5 animate-in fade-in">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2 text-rose-800 font-semibold text-xs sm:text-sm">
                  <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
                  <span>🚨 Duplicate Match Alert: Bank Ledger TXN-47 double-booked across 2 invoices</span>
                </div>
                <button
                  onClick={handleAutoResolveDuplicates}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs shadow-xs transition-all"
                >
                  <Wrench className="h-3.5 w-3.5" />
                  <span>Auto-Resolve Duplicates</span>
                </button>
              </div>
              <p className="text-xs text-rose-700 leading-relaxed">
                Ledger ID #47 ($7,100.00) is currently mapped to both <strong>Invoice #446</strong> and <strong>Invoice #496</strong>. Total claimed payments ($14,200.00) exceed bank feed by $7,100.00!
              </p>
            </div>
          )}

          {/* Success Banner when Duplicates Resolved */}
          {activeScenario.hasDuplicates && duplicatesResolved && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span className="font-semibold">Duplicate Discrepancy Resolved:</span>
              <span>Ledger TXN-47 unlinked from Invoice #496. Zero drift verified.</span>
            </div>
          )}

          {/* CFO Metric Counters Grid (Matches Real App) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-1">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <span>Total Volume</span>
                <Building2 className="h-4 w-4 text-blue-600" />
              </div>
              <p className="text-2xl font-bold font-mono text-slate-900">$73,500.00</p>
              <p className="text-[11px] text-slate-400">10 Total Invoices Ingested</p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-1">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <span>Pending Matching</span>
                <Calendar className="h-4 w-4 text-amber-600" />
              </div>
              <p className="text-2xl font-bold font-mono text-amber-600">
                {currentStatus === 'paid' || currentStatus === 'approved' ? '0' : '1'}
              </p>
              <p className="text-[11px] text-slate-400">Awaiting reconciliation engine</p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-1">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <span>Review Queue</span>
                <AlertTriangle className="h-4 w-4 text-rose-600" />
              </div>
              <p className="text-2xl font-bold font-mono text-rose-600">
                {currentStatus === 'flagged' || currentStatus === 'duplicate' ? '1' : '0'}
              </p>
              <p className="text-[11px] text-slate-400">Flagged exceptions requiring sign-off</p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-1">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <span>Auto-Match Rate</span>
                <Sparkles className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="text-2xl font-bold font-mono text-emerald-600">
                {currentStatus === 'paid' || currentStatus === 'approved' ? '100%' : '96.4%'}
              </p>
              <p className="text-[11px] text-slate-400">Straight-through resolution</p>
            </div>
          </div>

          {/* The Live Exceptions / Reconciliation Queue Table */}
          <div className="border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Reconciliation Workbench Queue
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 font-semibold">
                  1 Active Case
                </span>
              </div>
              <span className="text-xs text-slate-500 font-mono">TENANT_ID: #CORP-8821</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-white text-slate-500 font-medium">
                    <th className="py-3 px-4 w-[110px]">Invoice Ref</th>
                    <th className="py-3 px-4 w-[170px]">Vendor</th>
                    <th className="py-3 px-4 w-[110px]">Amount</th>
                    <th className="py-3 px-4 w-[170px]">Bank Ledger Feed</th>
                    <th className="py-3 px-4 w-[240px]">AI Discrepancy Analysis</th>
                    <th className="py-3 px-4 text-right w-[200px]">CFO Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  <tr className="hover:bg-slate-50/50 transition-colors">
                    {/* Invoice Ref */}
                    <td className="py-4 px-4 font-mono font-semibold text-slate-900">
                      <div>{activeScenario.invoiceNumber}</div>
                      <span className="text-[10px] text-slate-400 font-normal">ID #{activeScenario.invoiceId}</span>
                    </td>

                    {/* Vendor */}
                    <td className="py-4 px-4">
                      <div className="font-semibold text-slate-900">{activeScenario.vendor}</div>
                      <div className="text-[11px] text-slate-500 truncate max-w-[150px]">{activeScenario.vendorEmail}</div>
                    </td>

                    {/* Amount */}
                    <td className="py-4 px-4 font-mono font-bold text-slate-900">
                      {formatCurrency(activeScenario.amount)}
                      <div className="text-[10px] text-slate-400 font-normal">Due: {activeScenario.dueDate}</div>
                    </td>

                    {/* Bank Ledger */}
                    <td className="py-4 px-4">
                      <span className="font-mono text-slate-700 font-semibold bg-slate-100 px-2 py-1 rounded border border-slate-200 block text-center truncate">
                        {activeScenario.bankTxn}
                      </span>
                    </td>

                    {/* AI Discrepancy Note */}
                    <td className="py-4 px-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5">
                          {currentStatus === 'paid' || currentStatus === 'approved' ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <CheckCircle2 className="h-3 w-3" />
                              Auto-Reconciled
                            </span>
                          ) : currentStatus === 'inquired' ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                              <Mail className="h-3 w-3" />
                              Email Inquired
                            </span>
                          ) : currentStatus === 'rejected' ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                              <X className="h-3 w-3" />
                              CFO Rejected
                            </span>
                          ) : currentStatus === 'duplicate' ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 animate-pulse">
                              <AlertTriangle className="h-3 w-3" />
                              Duplicate Match
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                              <AlertTriangle className="h-3 w-3" />
                              Flagged Exception
                            </span>
                          )}
                        </div>
                        <p className="text-slate-600 text-[11px] leading-snug line-clamp-2">
                          {activeScenario.aiNote}
                        </p>
                        <button
                          onClick={() => setViewingDetail(activeScenario)}
                          className="text-indigo-600 hover:text-indigo-700 text-[10px] font-semibold underline decoration-indigo-300"
                        >
                          View Full AI Diagnostic →
                        </button>
                      </div>
                    </td>

                    {/* CFO Actions */}
                    <td className="py-4 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {/* Inquire Button */}
                        <button
                          onClick={() => setEmailModalItem(activeScenario)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-semibold transition-all shadow-xs"
                          title="Generate autonomous vendor clarification email"
                        >
                          <Mail className="h-3.5 w-3.5" />
                          <span>Inquire</span>
                        </button>

                        {/* Approve Button */}
                        <button
                          onClick={() => handleCfoAction('approve')}
                          disabled={currentStatus === 'approved'}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-all shadow-xs disabled:opacity-50"
                          title="Accept and clear exception"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>Approve</span>
                        </button>

                        {/* Reject Button */}
                        <button
                          onClick={() => handleCfoAction('reject')}
                          disabled={currentStatus === 'rejected'}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 text-xs font-semibold transition-all shadow-xs disabled:opacity-50"
                          title="Reject and send back to AP"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>Reject</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Toast Notification Bar */}
          {activeToast && (
            <div className="p-3.5 rounded-xl bg-slate-900 text-white text-xs flex items-center justify-between shadow-xl animate-in slide-in-from-bottom-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                <span>{activeToast}</span>
              </div>
              <button
                onClick={() => setActiveToast(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                ✕
              </button>
            </div>
          )}
        </div>

        {/* Modal: Full AI Diagnostic Breakdown */}
        {viewingDetail && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
            <div className="bg-white rounded-3xl border border-slate-200 max-w-lg w-full p-6 space-y-4 shadow-2xl animate-in zoom-in-95">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Bot className="h-5 w-5 text-indigo-600" />
                  <h3 className="font-bold text-slate-900 text-sm">
                    AI Diagnostic Report: {viewingDetail.invoiceNumber}
                  </h3>
                </div>
                <button
                  onClick={() => setViewingDetail(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-2 gap-2 font-mono">
                  <div>
                    <span className="text-slate-400 block text-[10px]">INVOICE AMOUNT</span>
                    <span className="font-bold text-slate-900">{formatCurrency(viewingDetail.amount)}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">BANK LEDGER</span>
                    <span className="font-bold text-indigo-600">{formatCurrency(viewingDetail.bankAmount)}</span>
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="font-semibold text-slate-700">Autonomous Reasoning Trace:</span>
                  <div className="p-3.5 rounded-xl bg-slate-900 text-slate-200 font-mono text-[11px] leading-relaxed whitespace-pre-wrap">
                    {viewingDetail.fullAiDiagnostic}
                  </div>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  onClick={() => setViewingDetail(null)}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs transition-colors"
                >
                  Close Report
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Autonomous Vendor Email Clarification Dispatch */}
        {emailModalItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
            <div className="bg-white rounded-3xl border border-slate-200 max-w-xl w-full p-6 space-y-4 shadow-2xl animate-in zoom-in-95">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Mail className="h-5 w-5 text-indigo-600" />
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">
                      Autonomous Vendor Clarification Dispatch
                    </h3>
                    <p className="text-[11px] text-slate-500">Auto-generated draft based on 5-layer shortfall analysis</p>
                  </div>
                </div>
                <button
                  onClick={() => setEmailModalItem(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="text-slate-500 font-medium block text-[11px] mb-1">To Vendor Email:</label>
                  <input
                    type="text"
                    readOnly
                    value={emailModalItem.vendorEmail}
                    className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 font-mono text-xs"
                  />
                </div>

                <div>
                  <label className="text-slate-500 font-medium block text-[11px] mb-1">Subject:</label>
                  <input
                    type="text"
                    readOnly
                    value={`Clarification Request: Discrepancy on Invoice #${emailModalItem.invoiceNumber}`}
                    className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 font-medium text-xs"
                  />
                </div>

                <div>
                  <label className="text-slate-500 font-medium block text-[11px] mb-1">AI Draft Body:</label>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 font-sans text-xs text-slate-700 space-y-2 leading-relaxed">
                    <p>Dear {emailModalItem.vendor} Accounts Receivable Team,</p>
                    <p>
                      Our automated treasury system has processed Invoice <strong>#{emailModalItem.invoiceNumber}</strong> dated {emailModalItem.dueDate} for <strong>{formatCurrency(emailModalItem.amount)}</strong>.
                    </p>
                    <p>
                      We noticed a discrepancy against our bank settlement of <strong>{formatCurrency(emailModalItem.bankAmount)}</strong> (shortfall of {formatCurrency(emailModalItem.amount - emailModalItem.bankAmount)}).
                    </p>
                    <p>
                      Could you please confirm if this represents an applied banking wire fee, merchant charge, or partial milestone credit so we can balance our general ledger?
                    </p>
                    <p>Sincerely,<br />SynaptiFi Finance Operations</p>
                  </div>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between border-t border-slate-100">
                <span className="text-[11px] text-slate-400 font-mono">
                  DISPATCH VIA: GMAIL SMTP / SENDGRID
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setEmailModalItem(null)}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSendVendorEmail}
                    disabled={isSendingEmail}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs shadow-md shadow-indigo-600/20 transition-all active:scale-95 disabled:opacity-60"
                  >
                    {isSendingEmail ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Sending Email...</span>
                      </>
                    ) : (
                      <>
                        <Send className="h-3.5 w-3.5" />
                        <span>Send Clarification Email</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

      </div>
    </section>
  )
}
