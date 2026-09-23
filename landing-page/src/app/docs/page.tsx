'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import {
  FileSpreadsheet,
  ArrowRight,
  Sparkles,
  ShieldCheck,
  Zap,
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Mail,
  Search,
  Code,
  Layers,
  Terminal,
  Database,
  ExternalLink,
  ChevronRight,
  Copy,
  Check,
  Split,
  Sliders,
  Clock,
  DollarSign,
  ArrowUpRight,
} from 'lucide-react'

// Interactive Scenario Definitions for Animated Pipeline
interface PipelineStep {
  id: string
  title: string
  subtitle: string
  icon: any
  status: 'active' | 'completed' | 'waiting'
  data: Record<string, any>
}

export default function DocsPage() {
  const [activeSection, setActiveSection] = useState<'overview' | 'protocol' | 'split' | 'duplicate' | 'vendor' | 'search' | 'billing' | 'api'>('overview')
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null)

  // Animated Visualizer State
  const [activeStage, setActiveStage] = useState<number>(0)
  const [isPlaying, setIsPlaying] = useState<boolean>(true)
  const [selectedScenario, setSelectedScenario] = useState<'clean' | 'shortfall' | 'split' | 'duplicate'>('shortfall')

  // Interactive 5-Layer Calculator State
  const [calcInvoiceAmount, setCalcInvoiceAmount] = useState<number>(6550)
  const [calcBankAmount, setCalcBankAmount] = useState<number>(6400)
  const [calcMaxFee, setCalcMaxFee] = useState<number>(100)
  const [calcMaxFeePct, setCalcMaxFeePct] = useState<number>(5.0)

  // Scenario descriptions
  const scenarios = {
    clean: {
      name: '1:1 Direct Settlement',
      invoice: { vendor: 'Datadog Inc', invoiceNo: 'INV-8832', amount: 3200.0, due: '2026-10-15' },
      bank: { desc: 'WIRE / DATADOG RECON', amount: 3200.0, date: '2026-10-12' },
      diff: 0,
      decision: 'AUTO_SETTLE_PAID',
    },
    shortfall: {
      name: '5-Layer Fee Shortfall (Stripe -$150)',
      invoice: { vendor: 'Stripe SaaS Checkout', invoiceNo: 'INV-4091', amount: 6550.0, due: '2026-10-18' },
      bank: { desc: 'STRIPE PAYOUT BATCH 490', amount: 6400.0, date: '2026-10-17' },
      diff: 150,
      decision: 'FLAG_HUMAN_REVIEW_DOLLAR_LIMIT_EXCEEDED',
    },
    split: {
      name: 'Multi-Tranche Split Allocation',
      invoice: { vendor: 'NVIDIA Hardware AP', invoiceNo: 'INV-NV-904', amount: 15000.0, due: '2026-11-01' },
      bank: { desc: 'WIRE 1 ($9,000) + WIRE 2 ($6,000)', amount: 15000.0, date: '2026-10-20' },
      diff: 0,
      decision: 'REQUIRE_HUMAN_SPLIT_SIGN_OFF',
    },
    duplicate: {
      name: 'Anti-Duplicate Collision Shield',
      invoice: { vendor: 'Oracle Cloud ERP', invoiceNo: 'INV-ORA-11', amount: 8900.0, due: '2026-10-25' },
      bank: { desc: 'WIRE REF #9012 (Already matched to Inv #32)', amount: 8900.0, date: '2026-10-21' },
      diff: 0,
      decision: 'BLOCK_DUPLICATE_REJECT_MATCH',
    },
  }

  // Animation ticker for interactive visual pipeline
  useEffect(() => {
    if (!isPlaying) return
    const interval = setInterval(() => {
      setActiveStage((prev) => (prev + 1) % 5)
    }, 2800)
    return () => clearInterval(interval)
  }, [isPlaying])

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text)
    setCopiedCodeId(id)
    setTimeout(() => setCopiedCodeId(null), 2000)
  }

  // Live 5-Layer Calculator computations
  const shortfallAmount = Math.max(0, calcInvoiceAmount - calcBankAmount)
  const shortfallPct = calcInvoiceAmount > 0 ? (shortfallAmount / calcInvoiceAmount) * 100 : 0
  const isPctExceeded = shortfallPct > calcMaxFeePct
  const isCeilingExceeded = shortfallAmount > calcMaxFee
  const isEscrow = isPctExceeded || isCeilingExceeded

  return (
    <div className="min-h-screen bg-white text-slate-900 font-sans antialiased selection:bg-indigo-500 selection:text-white">
      {/* Top Sticky Header */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/" className="flex items-center gap-2.5 group">
              <div className="h-9 w-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-md shadow-indigo-600/20 group-hover:scale-105 transition-transform">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <div className="flex flex-col">
                <div className="flex items-center gap-1.5">
                  <span className="text-base font-extrabold tracking-tight text-slate-900">SynaptiFi</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-semibold border border-indigo-200">
                    DOCS
                  </span>
                </div>
                <span className="text-[9px] font-mono text-slate-400">Autonomous Finance Operations</span>
              </div>
            </Link>

            <div className="hidden md:flex items-center gap-1 text-xs text-slate-400 pl-4 border-l border-slate-200">
              <span>Platform v2.0</span>
              <span>•</span>
              <span className="text-emerald-600 font-medium">Reconciliation Engine API Active</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <a
              href="http://localhost:5173"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs transition-colors shadow-xs"
            >
              <span>Launch App</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </header>

      {/* Main Documentation Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Navigation Sidebar */}
          <aside className="lg:col-span-3 space-y-6">
            <div className="sticky top-24 space-y-6">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider font-mono mb-3">
                  Documentation Guide
                </p>
                <nav className="space-y-1">
                  {[
                    { id: 'overview', label: '1. Architecture & Live Flow', icon: Layers },
                    { id: 'protocol', label: '2. 5-Layer Fee Protocol', icon: Sliders },
                    { id: 'split', label: '3. Multi-Tranche Split Solver', icon: Split },
                    { id: 'duplicate', label: '4. Anti-Duplicate Gate', icon: ShieldCheck },
                    { id: 'vendor', label: '5. Autonomous Inquiries', icon: Mail },
                    { id: 'search', label: '6. AI Search & Intelligence', icon: Sparkles },
                    { id: 'billing', label: '7. Subscriptions & Quotas', icon: DollarSign },
                    { id: 'api', label: '8. REST API Reference', icon: Terminal },
                  ].map((item) => {
                    const Icon = item.icon
                    const isSelected = activeSection === item.id
                    return (
                      <button
                        key={item.id}
                        onClick={() => setActiveSection(item.id as any)}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-left transition-all ${
                          isSelected
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'text-slate-600 hover:text-indigo-600 hover:bg-white'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <Icon className="h-4 w-4 shrink-0" />
                          <span>{item.label}</span>
                        </div>
                        <ChevronRight className={`h-3.5 w-3.5 transition-transform ${isSelected ? 'rotate-90' : 'opacity-40'}`} />
                      </button>
                    )
                  })}
                </nav>
              </div>

              {/* Quick Jump Callout */}
              <div className="p-4 rounded-2xl bg-indigo-50/60 border border-indigo-100 text-indigo-950 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-indigo-700">
                  <Zap className="h-4 w-4 text-indigo-600" />
                  <span>Interactive Walkthrough</span>
                </div>
                <p className="text-[11px] text-indigo-800 leading-relaxed">
                  Use the live animated visualizer below to step through actual pipeline execution and test the 5-layer shortfall calculator.
                </p>
              </div>
            </div>
          </aside>

          {/* Main Content Area */}
          <main className="lg:col-span-9 space-y-12">
            {/* ========================================================================= */}
            {/* REAL APPLICATION ANIMATED PIPELINE VISUALIZER                             */}
            {/* ========================================================================= */}
            <section className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[11px] font-mono font-semibold">
                    <Sparkles className="h-3 w-3 text-indigo-600" />
                    <span>REAL-TIME ANIMATED WORKFLOW SIMULATION</span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight mt-1.5">
                    How SynaptiFi Operates in 5 Autonomous Stages
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Watch invoices traverse multi-modal OCR, 5-layer fee checks, and anti-duplicate barriers to automatic settlement.
                  </p>
                </div>

                {/* Animation Controls */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setIsPlaying(!isPlaying)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold shadow-2xs transition-colors"
                  >
                    {isPlaying ? <Pause className="h-3.5 w-3.5 text-amber-600" /> : <Play className="h-3.5 w-3.5 text-emerald-600" />}
                    <span>{isPlaying ? 'Pause' : 'Auto Play'}</span>
                  </button>
                  <button
                    onClick={() => setActiveStage(0)}
                    className="p-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 transition-colors"
                    title="Restart Simulation"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Scenario Picker */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-[11px] font-mono text-slate-400 uppercase font-semibold">
                  Test Scenario:
                </span>
                {(['shortfall', 'clean', 'split', 'duplicate'] as const).map((scKey) => (
                  <button
                    key={scKey}
                    onClick={() => {
                      setSelectedScenario(scKey)
                      setActiveStage(0)
                    }}
                    className={`text-xs px-3 py-1 rounded-full font-medium transition-all ${
                      selectedScenario === scKey
                        ? 'bg-indigo-600 text-white font-semibold shadow-2xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {scenarios[scKey].name}
                  </button>
                ))}
              </div>

              {/* 5-Stage Interactive Pipeline Animation */}
              <div className="relative pt-4 pb-2">
                {/* Horizontal Pipeline Track */}
                <div className="hidden md:block absolute top-12 left-8 right-8 h-1 bg-slate-200 z-0">
                  <div
                    className="h-full bg-gradient-to-r from-indigo-500 via-purple-500 to-emerald-500 transition-all duration-700"
                    style={{ width: `${(activeStage / 4) * 100}%` }}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-5 gap-4 relative z-10">
                  {[
                    {
                      step: 1,
                      name: 'Vision Ingestion',
                      desc: 'PDF/CSV Extracted',
                      icon: Database,
                      stageIdx: 0,
                    },
                    {
                      step: 2,
                      name: '5-Layer Evaluation',
                      desc: 'Shortfall & Fee Cap',
                      icon: Sliders,
                      stageIdx: 1,
                    },
                    {
                      step: 3,
                      name: 'Subset-Sum Split',
                      desc: 'Partial Combinations',
                      icon: Split,
                      stageIdx: 2,
                    },
                    {
                      step: 4,
                      name: 'Anti-Duplicate Barrier',
                      desc: 'Ledger Lock Gate',
                      icon: ShieldCheck,
                      stageIdx: 3,
                    },
                    {
                      step: 5,
                      name: 'Settlement & Escrow',
                      desc: 'Autonomous Action',
                      icon: CheckCircle2,
                      stageIdx: 4,
                    },
                  ].map((st) => {
                    const isCurrent = activeStage === st.stageIdx
                    const isPassed = activeStage > st.stageIdx
                    const Icon = st.icon

                    return (
                      <div
                        key={st.step}
                        onClick={() => setActiveStage(st.stageIdx)}
                        className={`cursor-pointer rounded-2xl p-4 transition-all duration-300 flex flex-col items-center text-center border ${
                          isCurrent
                            ? 'bg-indigo-50/80 border-indigo-400 shadow-md ring-2 ring-indigo-500/20 scale-102'
                            : isPassed
                            ? 'bg-emerald-50/50 border-emerald-200'
                            : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div
                          className={`h-10 w-10 rounded-xl flex items-center justify-center mb-2.5 transition-colors ${
                            isCurrent
                              ? 'bg-indigo-600 text-white animate-pulse'
                              : isPassed
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                        <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">
                          STAGE 0{st.step}
                        </span>
                        <h4 className="text-xs font-bold text-slate-900 mt-0.5">{st.name}</h4>
                        <p className="text-[10px] text-slate-500 mt-0.5">{st.desc}</p>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Dynamic State Inspector Card */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-indigo-600 animate-ping" />
                    <span className="text-xs font-mono font-bold text-indigo-700">
                      LIVE STAGE 0{activeStage + 1} STATE MONITOR:
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-500">
                    Target: {scenarios[selectedScenario].invoice.vendor}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div className="bg-white p-3 rounded-xl border border-slate-200">
                    <span className="text-[10px] text-slate-400 font-mono">INVOICE PAYLOAD</span>
                    <p className="font-bold text-slate-900 mt-1">{scenarios[selectedScenario].invoice.invoiceNo}</p>
                    <p className="text-slate-600">${scenarios[selectedScenario].invoice.amount.toLocaleString()}</p>
                  </div>
                  <div className="bg-white p-3 rounded-xl border border-slate-200">
                    <span className="text-[10px] text-slate-400 font-mono">BANK TRANSACTION</span>
                    <p className="font-bold text-slate-900 mt-1">{scenarios[selectedScenario].bank.desc}</p>
                    <p className="text-slate-600">${scenarios[selectedScenario].bank.amount.toLocaleString()}</p>
                  </div>
                  <div className="bg-white p-3 rounded-xl border border-slate-200">
                    <span className="text-[10px] text-slate-400 font-mono">ENGINE DECISION</span>
                    <p className="font-bold font-mono text-indigo-700 mt-1">
                      {activeStage === 4 ? scenarios[selectedScenario].decision : 'PROCESSING...'}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {activeStage === 4 ? 'Execution finalized' : 'Sub-agents validating rules'}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* ========================================================================= */}
            {/* SECTION 1: ARCHITECTURE & SYSTEM OVERVIEW                                  */}
            {/* ========================================================================= */}
            <section className="space-y-6">
              <div>
                <h3 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                  1. Platform Architecture & Data Flow
                </h3>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                  SynaptiFi is structured around an asynchronous micro-kernel designed for high-concurrency enterprise settlement with complete tenant isolation.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-5 rounded-2xl border border-slate-200 bg-white space-y-2">
                  <div className="h-8 w-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold font-mono text-xs">
                    01
                  </div>
                  <h4 className="text-sm font-bold text-slate-900">Async FastAPI Core</h4>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Sub-200ms RESTful endpoints powered by Python 3.14 async/await concurrency, handling hundreds of concurrent batch uploads with zero thread blocking.
                  </p>
                </div>

                <div className="p-5 rounded-2xl border border-slate-200 bg-white space-y-2">
                  <div className="h-8 w-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold font-mono text-xs">
                    02
                  </div>
                  <h4 className="text-sm font-bold text-slate-900">LangGraph ReAct Agent</h4>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Multi-modal reasoning loop evaluating invoice metadata against bank deposits, generating plain-text inquiries and enforcing strict idempotency.
                  </p>
                </div>

                <div className="p-5 rounded-2xl border border-slate-200 bg-white space-y-2">
                  <div className="h-8 w-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold font-mono text-xs">
                    03
                  </div>
                  <h4 className="text-sm font-bold text-slate-900">PostgreSQL Strict Isolation</h4>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Cryptographic tenant perimeter where every invoice, ledger deposit, reminder, and alert is keyed by <code>user_id</code> with composite indices.
                  </p>
                </div>
              </div>
            </section>

            {/* ========================================================================= */}
            {/* SECTION 2: 5-LAYER SHORTFALL & FEE PROTOCOL                               */}
            {/* ========================================================================= */}
            <section className="space-y-6 pt-4 border-t border-slate-100">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 text-[11px] font-mono font-semibold border border-purple-200">
                  <Sliders className="h-3 w-3" />
                  <span>FINANCIAL MATH CORE</span>
                </div>
                <h3 className="text-2xl font-extrabold text-slate-900 tracking-tight mt-1.5">
                  2. The 5-Layer Shortfall &amp; Fee Protocol
                </h3>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                  Real bank wires and payment processor payouts almost never match 100% due to merchant fees, intermediary bank routing charges, and exchange fees. SynaptiFi eliminates false alarms while catching real dollar leaks through a 5-layer mathematical check.
                </p>
              </div>

              {/* Interactive 5-Layer Shortfall Calculator */}
              <div className="rounded-3xl border border-indigo-200 bg-indigo-50/40 p-6 space-y-6">
                <div className="flex items-center justify-between border-b border-indigo-100 pb-4">
                  <div>
                    <h4 className="text-sm font-bold text-indigo-950 flex items-center gap-2">
                      <Zap className="h-4 w-4 text-indigo-600" />
                      <span>Live 5-Layer Protocol Sandbox</span>
                    </h4>
                    <p className="text-xs text-indigo-800">
                      Adjust amounts to see how the engine categorizes shortfall in real time.
                    </p>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-xs font-mono font-bold ${
                    isEscrow ? 'bg-rose-100 text-rose-800 border border-rose-200' : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                  }`}>
                    {isEscrow ? 'ACTION: HUMAN ESCROW' : 'ACTION: AUTO-ABSORB & SETTLE'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Invoice Amount ($)</label>
                    <input
                      type="number"
                      value={calcInvoiceAmount}
                      onChange={(e) => setCalcInvoiceAmount(Number(e.target.value))}
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-300 bg-white font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Bank Payment Received ($)</label>
                    <input
                      type="number"
                      value={calcBankAmount}
                      onChange={(e) => setCalcBankAmount(Number(e.target.value))}
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-300 bg-white font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Max Shortfall % Limit</label>
                    <input
                      type="number"
                      value={calcMaxFeePct}
                      onChange={(e) => setCalcMaxFeePct(Number(e.target.value))}
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-300 bg-white font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Max Dollar Ceiling ($)</label>
                    <input
                      type="number"
                      value={calcMaxFee}
                      onChange={(e) => setCalcMaxFee(Number(e.target.value))}
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-300 bg-white font-mono font-bold"
                    />
                  </div>
                </div>

                {/* Calculation Breakdown Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div className="bg-white p-3.5 rounded-xl border border-indigo-100 shadow-2xs">
                    <p className="text-[10px] font-mono text-slate-400">LAYER 1: SHORTFALL %</p>
                    <p className="text-base font-bold text-slate-900 mt-1">{shortfallPct.toFixed(2)}%</p>
                    <p className={`text-[11px] mt-1 ${isPctExceeded ? 'text-rose-600 font-semibold' : 'text-emerald-600'}`}>
                      {isPctExceeded ? `> ${calcMaxFeePct}% (Exceeds limit -> Escrow)` : `<= ${calcMaxFeePct}% (Passes to Layer 2)`}
                    </p>
                  </div>

                  <div className="bg-white p-3.5 rounded-xl border border-indigo-100 shadow-2xs">
                    <p className="text-[10px] font-mono text-slate-400">LAYER 2: ABSOLUTE CEILING</p>
                    <p className="text-base font-bold text-slate-900 mt-1">${shortfallAmount.toFixed(2)}</p>
                    <p className={`text-[11px] mt-1 ${isCeilingExceeded ? 'text-rose-600 font-semibold' : 'text-emerald-600'}`}>
                      {isCeilingExceeded ? `> $${calcMaxFee} limit (Exceeds ceiling -> Escrow)` : `<= $${calcMaxFee} limit (Passes to Layer 3)`}
                    </p>
                  </div>

                  <div className="bg-white p-3.5 rounded-xl border border-indigo-100 shadow-2xs">
                    <p className="text-[10px] font-mono text-slate-400">LAYER 3 & 4: ABSORPTION</p>
                    <p className="text-base font-bold text-slate-900 mt-1">
                      {isEscrow ? 'Blocked' : 'Journal Write-off'}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      {isEscrow ? 'Drafts Vendor Discrepancy Inquiry' : 'Auto-credited to Bank Fee Expense'}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* ========================================================================= */}
            {/* SECTION 3: MULTI-TRANCHE SPLIT SOLVER                                     */}
            {/* ========================================================================= */}
            <section className="space-y-6 pt-4 border-t border-slate-100">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[11px] font-mono font-semibold border border-blue-200">
                  <Split className="h-3 w-3" />
                  <span>COMBINATORIAL SOLVER</span>
                </div>
                <h3 className="text-2xl font-extrabold text-slate-900 tracking-tight mt-1.5">
                  3. Multi-Tranche Split Reconciliation
                </h3>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                  When a large enterprise vendor invoice is settled across two or more separate wire transfers (e.g. $9,000 + $6,000 = $15,000), traditional 1:1 match engines fail. SynaptiFi utilizes an optimized subset-sum solver to group matching transactions.
                </p>
              </div>

              <div className="bg-slate-900 text-slate-100 rounded-2xl p-5 font-mono text-xs overflow-x-auto space-y-2">
                <div className="flex items-center justify-between text-slate-400 border-b border-slate-800 pb-2 mb-2">
                  <span>Subset-Sum Decision Logic (O(k · 2^(N/2)))</span>
                  <span className="text-emerald-400">Strict Human Sign-off Policy</span>
                </div>
                <p className="text-slate-400">// Invoices are never silently split without CFO one-click approval</p>
                <p className="text-purple-300">def evaluate_split_match(invoice, bank_deposits):</p>
                <p className="pl-4 text-slate-300">target_sum = invoice.amount</p>
                <p className="pl-4 text-slate-300">candidates = find_exact_subsets(bank_deposits, target_sum, max_depth=10)</p>
                <p className="pl-4 text-amber-300">if candidates:</p>
                <p className="pl-8 text-emerald-300">stage_for_split_approval(invoice, candidates[0])</p>
                <p className="pl-8 text-slate-400">return "SPLIT_MATCH_STAGED_FOR_HUMAN_APPROVAL"</p>
              </div>
            </section>

            {/* ========================================================================= */}
            {/* SECTION 4: ANTI-DUPLICATE GATE                                            */}
            {/* ========================================================================= */}
            <section className="space-y-6 pt-4 border-t border-slate-100">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-mono font-semibold border border-emerald-200">
                  <ShieldCheck className="h-3 w-3" />
                  <span>LEDGER IMMUTABILITY</span>
                </div>
                <h3 className="text-2xl font-extrabold text-slate-900 tracking-tight mt-1.5">
                  4. Cryptographic Anti-Duplicate Gate
                </h3>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                  A common cause of audit failure is double-claiming: reconciling the same bank deposit twice against two different invoices. SynaptiFi prevents this at the database, agent, and auditor levels.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-5 rounded-2xl border border-slate-200 bg-white space-y-2">
                  <h4 className="text-xs font-bold text-slate-900 uppercase font-mono tracking-wider">
                    Prevention Mechanisms
                  </h4>
                  <ul className="text-xs text-slate-600 space-y-2 list-disc list-inside">
                    <li>Database unique constraint on <code>matched_ledger_id</code>.</li>
                    <li>ReAct Agent pre-check rejecting previously matched deposits.</li>
                    <li>Automatic exception routing if duplicate linkage is detected.</li>
                  </ul>
                </div>
                <div className="p-5 rounded-2xl border border-slate-200 bg-white space-y-2">
                  <h4 className="text-xs font-bold text-slate-900 uppercase font-mono tracking-wider">
                    Reconciliation Auditor
                  </h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    A background process regularly audits all historic records. If anomalies exist, one-click <code>Auto-Resolve</code> restores unallocated status and re-queues affected items.
                  </p>
                </div>
              </div>
            </section>

            {/* ========================================================================= */}
            {/* SECTION 5: AUTONOMOUS VENDOR INQUIRIES                                    */}
            {/* ========================================================================= */}
            <section className="space-y-6 pt-4 border-t border-slate-100">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-mono font-semibold border border-indigo-200">
                  <Mail className="h-3 w-3" />
                  <span>AUTONOMOUS COMMUNICATIONS</span>
                </div>
                <h3 className="text-2xl font-extrabold text-slate-900 tracking-tight mt-1.5">
                  5. Plain-Text Vendor Inquiries &amp; 48H Escalation
                </h3>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                  When an invoice is flagged with a discrepancy, the AI agent drafts a formal clarification inquiry. SynaptiFi strictly prohibits markdown asterisks in emails to ensure universal rendering across enterprise email clients.
                </p>
              </div>

              <div className="p-5 rounded-2xl border border-slate-200 bg-slate-50 font-mono text-xs space-y-3">
                <div className="flex items-center justify-between text-slate-400 border-b border-slate-200 pb-2">
                  <span>Drafted Plain-Text Inquiry Template</span>
                  <span className="text-indigo-600 font-bold">48-Hour SLA Timer Attached</span>
                </div>
                <p className="text-slate-800">
                  Subject: Payment Discrepancy Notice - Invoice #INV-4091 [Stripe SaaS Checkout]
                </p>
                <p className="text-slate-600 leading-relaxed">
                  Dear Stripe SaaS Checkout Accounts Receivable Team,<br /><br />
                  I hope this message finds you well. I am writing on behalf of the SynaptiFi Finance Team regarding Invoice #INV-4091 due on 2026-10-18.<br /><br />
                  During our autonomous financial reconciliation process, our system identified an unresolved payment discrepancy:<br />
                  &nbsp;&nbsp;- Invoiced Amount: $6,550.00<br />
                  &nbsp;&nbsp;- Amount Recorded in Bank Ledger: $6,400.00<br />
                  &nbsp;&nbsp;- Discrepancy Details: Received amount is $150.00 short of invoiced total.<br /><br />
                  Could you please review this transaction and provide updated remittance advice or an account statement?<br /><br />
                  Sincerely,<br />
                  SynaptiFi Autonomous Finance Team<br />
                  accounts@synaptifi.com
                </p>
              </div>
            </section>

            {/* ========================================================================= */}
            {/* SECTION 6: REST API REFERENCE                                             */}
            {/* ========================================================================= */}
            <section className="space-y-6 pt-4 border-t border-slate-100">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-mono font-semibold border border-slate-200">
                  <Terminal className="h-3 w-3" />
                  <span>DEVELOPER INTEGRATION</span>
                </div>
                <h3 className="text-2xl font-extrabold text-slate-900 tracking-tight mt-1.5">
                  6. REST API Reference &amp; Code Examples
                </h3>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                  Trigger reconciliation runs, ingest bulk invoices, or audit reconciliations programmatically.
                </p>
              </div>

              {/* API Snippet 1: Run Reconcile */}
              <div className="rounded-2xl border border-slate-200 bg-slate-900 text-slate-100 p-5 space-y-3 font-mono text-xs">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold">POST</span>
                    <span className="text-slate-300">/api/reconcile/run</span>
                  </div>
                  <button
                    onClick={() =>
                      copyToClipboard(
                        `curl -X POST http://localhost:8000/api/reconcile/run \\\n  -H "Authorization: Bearer <TOKEN>" \\\n  -H "Content-Type: application/json" \\\n  -d '{"allowed_bank_fee_percentage": 5.0, "max_allowed_bank_fee": 100.0}'`,
                        'api_run'
                      )
                    }
                    className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-white"
                  >
                    {copiedCodeId === 'api_run' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedCodeId === 'api_run' ? 'Copied' : 'Copy cURL'}</span>
                  </button>
                </div>
                <pre className="text-slate-300 overflow-x-auto">
{`curl -X POST http://localhost:8000/api/reconcile/run \\
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \\
  -H "Content-Type: application/json" \\
  -d '{
    "max_iterations": 15,
    "allowed_bank_fee_percentage": 5.0,
    "max_allowed_bank_fee": 100.0,
    "special_instructions": "Allow standard gateway fees up to $50"
  }'`}
                </pre>
              </div>

              {/* API Snippet 2: Audit */}
              <div className="rounded-2xl border border-slate-200 bg-slate-900 text-slate-100 p-5 space-y-3 font-mono text-xs">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-400 font-bold">GET</span>
                    <span className="text-slate-300">/api/reconciliation/audit</span>
                  </div>
                  <button
                    onClick={() =>
                      copyToClipboard(
                        `curl -X GET http://localhost:8000/api/reconciliation/audit \\\n  -H "Authorization: Bearer <TOKEN>"`,
                        'api_audit'
                      )
                    }
                    className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-white"
                  >
                    {copiedCodeId === 'api_audit' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedCodeId === 'api_audit' ? 'Copied' : 'Copy cURL'}</span>
                  </button>
                </div>
                <pre className="text-slate-300 overflow-x-auto">
{`curl -X GET http://localhost:8000/api/reconciliation/audit \\
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>"`}
                </pre>
              </div>
            </section>

            {/* Bottom CTA to App */}
            <div className="rounded-3xl border border-indigo-200 bg-gradient-to-r from-indigo-50 to-purple-50 p-8 flex flex-col sm:flex-row items-center justify-between gap-6">
              <div className="space-y-1 text-center sm:text-left">
                <h4 className="text-lg font-extrabold text-slate-900">
                  Ready to test SynaptiFi in real-time?
                </h4>
                <p className="text-xs text-slate-600">
                  Launch the application workbench, run the AI ReAct agent, and test multi-split reconciliation.
                </p>
              </div>
              <a
                href="http://localhost:5173"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs transition-all shadow-md shadow-indigo-600/20 shrink-0"
              >
                <span>Open SynaptiFi Portal</span>
                <ArrowRight className="h-4 w-4" />
              </a>
            </div>
          </main>
        </div>
      </div>
    </div>
  )
}
