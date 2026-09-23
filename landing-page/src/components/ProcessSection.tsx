'use client'

import React, { useState } from 'react'
import dynamic from 'next/dynamic'
import {
  FileText,
  ScanText,
  GitMerge,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  Clock,
  Sparkles,
  Zap,
} from 'lucide-react'

// Dynamically import 3D Canvas to avoid SSR issues
const ProcessPipeline3D = dynamic(() => import('./3d/ProcessPipeline3D'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[420px] md:h-[480px] rounded-2xl bg-zinc-950/80 border border-zinc-800 flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="h-8 w-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        <span className="text-xs font-mono text-zinc-400">LOADING 3D PROCESS ENGINE...</span>
      </div>
    </div>
  ),
})

export default function ProcessSection() {
  const [currentStep, setCurrentStep] = useState(0)

  const steps = [
    {
      id: 0,
      title: 'Multi-Modal Ingestion',
      subtitle: 'Zero-Template Ingest',
      icon: FileText,
      color: 'from-indigo-500 to-blue-500',
      textColor: 'text-indigo-400',
      borderColor: 'border-indigo-500/40',
      badge: 'INPUT LAYER',
      description:
        'Continuous ingestion of invoices, purchase orders, and bank ledger statements. Ingests raw PDFs, images, Excel sheets, and live Open Banking feeds with instant hashing.',
      metrics: [
        { label: 'Supported Formats', value: 'PDF, JPG, PNG, CSV, MT940' },
        { label: 'Throughput', value: '1,000+ docs / min' },
        { label: 'Deduplication', value: 'SHA-256 Pre-Scan' },
      ],
      samplePayload: {
        raw_source: 'vendor_invoice_october.pdf',
        sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
        origin: 'accounts-payable@enterprise.com',
        received_at: '2026-09-14T09:12:00Z',
      },
    },
    {
      id: 1,
      title: 'Neural Vision Extraction',
      subtitle: 'Structured Field Tokenization',
      icon: ScanText,
      color: 'from-purple-500 to-indigo-500',
      textColor: 'text-purple-400',
      borderColor: 'border-purple-500/40',
      badge: 'COGNITIVE LAYER',
      description:
        'Deep neural optical recognition and LLM parsing extract vendor identity, formatted invoice numbers, line items, VAT/tax breakdowns, and payment terms without predefined rules.',
      metrics: [
        { label: 'Extraction Confidence', value: '99.92%' },
        { label: 'Processing Speed', value: '180ms / doc' },
        { label: 'Field Accuracy', value: '100% Tax & Due Date' },
      ],
      samplePayload: {
        vendor_name: 'Acme Cloud Infrastructure Inc.',
        invoice_number: 'INV-2024-8819',
        total_amount: '$14,250.00',
        line_items_count: 8,
        due_date: '2026-10-01',
      },
    },
    {
      id: 2,
      title: 'AI Multi-Reconciliation',
      subtitle: 'Split Matching & Fuzzy Alignment',
      icon: GitMerge,
      color: 'from-emerald-500 to-teal-500',
      textColor: 'text-emerald-400',
      borderColor: 'border-emerald-500/40',
      badge: 'DECISION ENGINE',
      description:
        'Autonomous correlation algorithms match invoices with bank ledger entries. Features 1:1 exact matching, fuzzy vendor normalization, and automated multi-transaction split allocation.',
      metrics: [
        { label: 'Match Precision', value: '99.94%' },
        { label: 'Multi-Split Solver', value: 'Up to 20 sub-txns' },
        { label: 'Variance Tolerance', value: 'Zero Dollar Drift' },
      ],
      samplePayload: {
        matched_bank_ref: 'TXN-99420',
        bank_amount: '$14,250.00',
        variance: '$0.00',
        confidence_score: '99.98%',
        reconciliation_status: 'AUTOMATICALLY_RECONCILED',
      },
    },
    {
      id: 3,
      title: 'Settlement & 48H Defense',
      subtitle: 'Self-Healing General Ledger',
      icon: ShieldCheck,
      color: 'from-amber-500 to-rose-500',
      textColor: 'text-amber-400',
      borderColor: 'border-amber-500/40',
      badge: 'SETTLEMENT LAYER',
      description:
        'Approved transactions post to the General Ledger autonomously. Exceptions trigger instant AI-drafted vendor clarification emails and automated 48-hour escalation loops with audit CSVs.',
      metrics: [
        { label: 'Auto-Post Rate', value: '94.2% of All Volume' },
        { label: 'Escalation SLA', value: 'Strict 48-Hour Loop' },
        { label: 'Audit Trail', value: 'Immutable User Scoped' },
      ],
      samplePayload: {
        gl_posting_status: 'SUCCESSFUL',
        escalation_timer: '0h open (Auto-resolved)',
        vendor_notification: 'DISPATCHED_RECEIPT',
        data_isolation: 'TENANT_USER_ID_VERIFIED',
      },
    },
  ]

  const active = steps[currentStep]

  return (
    <section id="process" className="py-20 md:py-28 relative bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4 mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-mono shadow-xs">
            <Zap className="h-3.5 w-3.5 text-indigo-600" />
            <span>THE AUTONOMOUS LIFECYCLE</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 tracking-tight">
            How SynaptiFi Works in <span className="bg-gradient-to-r from-indigo-600 via-purple-600 to-emerald-600 bg-clip-text text-transparent">3D Real-Time</span>
          </h2>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            Witness the end-to-end transformation of unstructured financial documents into audited,
            reconciled general ledger entries through our interactive 3D pipeline simulator.
          </p>
        </div>

        {/* 3D Process Pipeline Canvas */}
        <div className="mb-10">
          <ProcessPipeline3D
            currentStep={currentStep}
            onStepSelect={(index) => setCurrentStep(index)}
          />
        </div>

        {/* Interactive Step Selector Tabs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-10">
          {steps.map((step) => {
            const Icon = step.icon
            const isSelected = currentStep === step.id
            return (
              <button
                key={step.id}
                onClick={() => setCurrentStep(step.id)}
                className={`text-left p-4 rounded-xl border transition-all duration-200 ${
                  isSelected
                    ? `bg-indigo-50/80 border-indigo-500 shadow-md shadow-indigo-600/10 scale-[1.02]`
                    : `bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/80 shadow-xs`
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className={`text-[11px] font-mono px-2 py-0.5 rounded-full ${
                    isSelected ? 'bg-indigo-600 text-white font-semibold' : 'bg-slate-100 text-slate-600'
                  }`}>
                    STAGE 0{step.id + 1}
                  </span>
                  <Icon className={`h-4 w-4 ${isSelected ? 'text-indigo-600' : 'text-slate-400'}`} />
                </div>
                <h4 className="text-sm font-bold text-slate-900">{step.title}</h4>
                <p className="text-xs text-slate-500 truncate mt-0.5">{step.subtitle}</p>
              </button>
            )
          })}
        </div>

        {/* Active Stage Detailed Breakdown Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm">
          {/* Left: Narrative & Metrics */}
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono uppercase tracking-wider font-semibold text-indigo-600">
                  {active.badge}
                </span>
                <span className="text-slate-300">•</span>
                <span className="text-xs text-slate-500">Step 0{active.id + 1} of 04</span>
              </div>
              <h3 className="text-2xl font-bold text-slate-900 tracking-tight">{active.title}</h3>
              <p className="text-slate-600 text-sm leading-relaxed">{active.description}</p>
            </div>

            {/* Key Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {active.metrics.map((m, idx) => (
                <div key={idx} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-[11px] font-medium text-slate-500">{m.label}</p>
                  <p className="text-sm font-bold font-mono text-slate-900 mt-1">{m.value}</p>
                </div>
              ))}
            </div>

            {/* Next Stage Quick Trigger */}
            <div className="pt-2 flex items-center gap-3">
              <button
                onClick={() => setCurrentStep((prev) => (prev + 1) % steps.length)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs transition-colors shadow-sm shadow-indigo-600/20"
              >
                <span>Advance to {steps[(currentStep + 1) % steps.length].title}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Right: Real Structured Data Payload Inspector */}
          <div className="lg:col-span-5 flex flex-col">
            <div className="rounded-xl bg-slate-900 border border-slate-800 p-4 font-mono text-xs text-slate-200 flex-1 flex flex-col justify-between shadow-xs">
              <div>
                <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-800 text-[11px] text-slate-400">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span>LIVE_PACKET_INSPECTOR</span>
                  </div>
                  <span className="text-emerald-400">STATUS: VERIFIED</span>
                </div>
                <pre className="text-[11px] text-slate-300 overflow-x-auto whitespace-pre-wrap leading-relaxed">
                  {JSON.stringify(active.samplePayload, null, 2)}
                </pre>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between text-[10px] text-slate-400">
                <span>ENCRYPTION: AES-256-GCM</span>
                <span>SCOPED TO USER_ID</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

