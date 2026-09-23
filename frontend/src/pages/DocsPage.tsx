import { useState, useEffect } from 'react'
import {
  Sparkles,
  ShieldCheck,
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  Mail,
  Layers,
  Terminal,
  Database,
  ChevronRight,
  Copy,
  Check,
  Split,
  Sliders,
  DollarSign,
  BookOpen,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { toast } from 'sonner'

export default function DocsPage() {
  const [activeSection, setActiveSection] = useState<'overview' | 'protocol' | 'split' | 'duplicate' | 'vendor' | 'search' | 'billing' | 'api'>('overview')
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null)

  // Animated Visualizer State
  const [activeStage, setActiveStage] = useState<number>(0)
  const [isPlaying, setIsPlaying] = useState<boolean>(true)
  const [selectedScenario, setSelectedScenario] = useState<'shortfall' | 'clean' | 'split' | 'duplicate'>('shortfall')

  // Interactive 5-Layer Calculator State
  const [calcInvoiceAmount, setCalcInvoiceAmount] = useState<number>(6550)
  const [calcBankAmount, setCalcBankAmount] = useState<number>(6400)
  const [calcMaxFee, setCalcMaxFee] = useState<number>(100)
  const [calcMaxFeePct, setCalcMaxFeePct] = useState<number>(5.0)

  // Scenarios for Animated Pipeline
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
    toast.success('Snippet copied to clipboard')
    setTimeout(() => setCopiedCodeId(null), 2000)
  }

  // Live 5-Layer Calculator computations
  const shortfallAmount = Math.max(0, calcInvoiceAmount - calcBankAmount)
  const shortfallPct = calcInvoiceAmount > 0 ? (shortfallAmount / calcInvoiceAmount) * 100 : 0
  const isPctExceeded = shortfallPct > calcMaxFeePct
  const isCeilingExceeded = shortfallAmount > calcMaxFee
  const isEscrow = isPctExceeded || isCeilingExceeded

  return (
    <div className="space-y-8 pb-16">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/80 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
              <BookOpen className="h-4 w-4" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              SynaptiFi Knowledge Base &amp; Docs
            </h1>
            <Badge variant="outline" className="text-[10px] px-2 py-0.5 font-mono">
              v2.0 Guide
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-1.5">
            Comprehensive architectural specifications, mathematical protocols, and interactive workflow simulations.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="gap-1 text-xs py-1 px-2.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Autonomous Engine: Active</span>
          </Badge>
        </div>
      </div>

      {/* Main Grid: Sidebar Nav + Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Navigation Sidebar */}
        <aside className="lg:col-span-3 space-y-4">
          <Card className="border-border">
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-xs font-bold uppercase font-mono text-muted-foreground tracking-wider">
                Table of Contents
              </CardTitle>
            </CardHeader>
            <CardContent className="p-2 space-y-1">
              {[
                { id: 'overview', label: '1. Animated Workflow', icon: Layers },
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
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-left transition-all ${
                      isSelected
                        ? 'bg-indigo-600 text-white font-semibold shadow-xs'
                        : 'text-muted-foreground hover:text-foreground hover:bg-muted'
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
            </CardContent>
          </Card>
        </aside>

        {/* Content Body */}
        <main className="lg:col-span-9 space-y-8">
          {/* ========================================================================= */}
          {/* INTERACTIVE ANIMATED WORKFLOW SIMULATOR                                   */}
          {/* ========================================================================= */}
          <Card className="border-border shadow-xs overflow-hidden">
            <CardHeader className="p-5 sm:p-6 border-b bg-muted/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <Badge variant="outline" className="text-[10px] font-mono border-indigo-200 text-indigo-700 dark:text-indigo-400">
                    <Sparkles className="h-3 w-3 mr-1 text-indigo-500" />
                    LIVE ANIMATED SIMULATION
                  </Badge>
                </div>
                <CardTitle className="text-lg font-bold">
                  How SynaptiFi Reconciles in 5 Real-Time Stages
                </CardTitle>
                <CardDescription className="text-xs mt-1">
                  Interactive state machine demonstrating ingestion, 5-layer shortfall checks, and automated settlements.
                </CardDescription>
              </div>

              {/* Controls */}
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setIsPlaying(!isPlaying)}
                  className="gap-1.5 text-xs h-8"
                >
                  {isPlaying ? <Pause className="h-3.5 w-3.5 text-amber-500" /> : <Play className="h-3.5 w-3.5 text-emerald-500" />}
                  <span>{isPlaying ? 'Pause' : 'Auto Play'}</span>
                </Button>
                <Button
                  size="icon"
                  variant="outline"
                  onClick={() => setActiveStage(0)}
                  className="h-8 w-8"
                  title="Restart"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </Button>
              </div>
            </CardHeader>

            <CardContent className="p-5 sm:p-6 space-y-6">
              {/* Scenario Selector */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-mono text-muted-foreground font-semibold">
                  Test Scenario:
                </span>
                {(['shortfall', 'clean', 'split', 'duplicate'] as const).map((scKey) => (
                  <Button
                    key={scKey}
                    size="sm"
                    variant={selectedScenario === scKey ? 'default' : 'outline'}
                    onClick={() => {
                      setSelectedScenario(scKey)
                      setActiveStage(0)
                    }}
                    className={`text-xs h-7 px-3 ${selectedScenario === scKey ? 'bg-indigo-600 hover:bg-indigo-700 text-white' : ''}`}
                  >
                    {scenarios[scKey].name}
                  </Button>
                ))}
              </div>

              {/* 5-Stage Animated Nodes */}
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                {[
                  { step: 1, name: 'Vision OCR', desc: 'PDF / CSV Ingest', icon: Database, idx: 0 },
                  { step: 2, name: '5-Layer Fee', desc: 'Shortfall Check', icon: Sliders, idx: 1 },
                  { step: 3, name: 'Split Solver', desc: 'Subset-Sum', icon: Split, idx: 2 },
                  { step: 4, name: 'Anti-Duplicate', desc: 'Ledger Barrier', icon: ShieldCheck, idx: 3 },
                  { step: 5, name: 'Settlement', desc: 'Action & Escrow', icon: CheckCircle2, idx: 4 },
                ].map((st) => {
                  const isCurrent = activeStage === st.idx
                  const isPassed = activeStage > st.idx
                  const Icon = st.icon

                  return (
                    <div
                      key={st.step}
                      onClick={() => setActiveStage(st.idx)}
                      className={`cursor-pointer rounded-xl p-3.5 text-center transition-all border ${
                        isCurrent
                          ? 'bg-indigo-50/90 dark:bg-indigo-950/40 border-indigo-500 shadow-md ring-2 ring-indigo-500/20'
                          : isPassed
                          ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-500/40'
                          : 'bg-card border-border hover:border-muted-foreground/30'
                      }`}
                    >
                      <div
                        className={`mx-auto h-8 w-8 rounded-lg flex items-center justify-center mb-2 ${
                          isCurrent
                            ? 'bg-indigo-600 text-white animate-pulse'
                            : isPassed
                            ? 'bg-emerald-600 text-white'
                            : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <span className="text-[9px] font-mono font-bold text-muted-foreground uppercase">
                        STAGE 0{st.step}
                      </span>
                      <p className="text-xs font-bold text-foreground mt-0.5">{st.name}</p>
                      <p className="text-[10px] text-muted-foreground">{st.desc}</p>
                    </div>
                  )
                })}
              </div>

              {/* State Monitor Inspector */}
              <div className="rounded-xl border border-border bg-muted/40 p-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-indigo-600 animate-ping" />
                    <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                      LIVE STAGE 0{activeStage + 1} MONITOR
                    </span>
                  </div>
                  <span className="font-mono text-muted-foreground">
                    Vendor: {scenarios[selectedScenario].invoice.vendor}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="bg-card p-3 rounded-lg border border-border">
                    <span className="text-[10px] text-muted-foreground font-mono">INVOICE</span>
                    <p className="font-bold text-foreground mt-0.5">{scenarios[selectedScenario].invoice.invoiceNo}</p>
                    <p className="text-muted-foreground">${scenarios[selectedScenario].invoice.amount.toLocaleString()}</p>
                  </div>
                  <div className="bg-card p-3 rounded-lg border border-border">
                    <span className="text-[10px] text-muted-foreground font-mono">BANK RECORD</span>
                    <p className="font-bold text-foreground mt-0.5">{scenarios[selectedScenario].bank.desc}</p>
                    <p className="text-muted-foreground">${scenarios[selectedScenario].bank.amount.toLocaleString()}</p>
                  </div>
                  <div className="bg-card p-3 rounded-lg border border-border">
                    <span className="text-[10px] text-muted-foreground font-mono">ACTION OUTCOME</span>
                    <p className="font-bold font-mono text-indigo-600 dark:text-indigo-400 mt-0.5">
                      {activeStage === 4 ? scenarios[selectedScenario].decision : 'EVALUATING RULES...'}
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      {activeStage === 4 ? 'Pipeline execution complete' : 'Sub-agents validating ledger constraints'}
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* ========================================================================= */}
          {/* SECTION 2: 5-LAYER SHORTFALL CALCULATOR                                   */}
          {/* ========================================================================= */}
          <Card className="border-border shadow-xs">
            <CardHeader className="p-5 sm:p-6 border-b">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base font-bold flex items-center gap-2">
                    <Sliders className="h-4 w-4 text-indigo-600" />
                    <span>Interactive 5-Layer Fee Shortfall Simulator</span>
                  </CardTitle>
                  <CardDescription className="text-xs mt-1">
                    Test the mathematical decision boundary for payment gateway interchange fees and wire deductions.
                  </CardDescription>
                </div>
                <Badge variant={isEscrow ? 'destructive' : 'secondary'} className="text-xs font-mono font-bold">
                  {isEscrow ? 'ACTION: HUMAN ESCROW' : 'ACTION: AUTO-ABSORB & SETTLE'}
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="p-5 sm:p-6 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                <div>
                  <label className="font-medium text-foreground block mb-1">Invoice Amount ($)</label>
                  <Input
                    type="number"
                    value={calcInvoiceAmount}
                    onChange={(e) => setCalcInvoiceAmount(Number(e.target.value))}
                    className="font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="font-medium text-foreground block mb-1">Bank Payment Received ($)</label>
                  <Input
                    type="number"
                    value={calcBankAmount}
                    onChange={(e) => setCalcBankAmount(Number(e.target.value))}
                    className="font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="font-medium text-foreground block mb-1">Max Shortfall % Limit</label>
                  <Input
                    type="number"
                    value={calcMaxFeePct}
                    onChange={(e) => setCalcMaxFeePct(Number(e.target.value))}
                    className="font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="font-medium text-foreground block mb-1">Max Dollar Ceiling ($)</label>
                  <Input
                    type="number"
                    value={calcMaxFee}
                    onChange={(e) => setCalcMaxFee(Number(e.target.value))}
                    className="font-mono text-xs"
                  />
                </div>
              </div>

              {/* Breakdown Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="p-3.5 rounded-xl border border-border bg-card">
                  <p className="text-[10px] font-mono text-muted-foreground">LAYER 1: SHORTFALL %</p>
                  <p className="text-base font-bold text-foreground mt-1">{shortfallPct.toFixed(2)}%</p>
                  <p className={`text-[11px] mt-1 ${isPctExceeded ? 'text-destructive font-semibold' : 'text-emerald-600'}`}>
                    {isPctExceeded ? `> ${calcMaxFeePct}% (Exceeds limit -> Escrow)` : `<= ${calcMaxFeePct}% (Passes to Layer 2)`}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-border bg-card">
                  <p className="text-[10px] font-mono text-muted-foreground">LAYER 2: ABSOLUTE CEILING</p>
                  <p className="text-base font-bold text-foreground mt-1">${shortfallAmount.toFixed(2)}</p>
                  <p className={`text-[11px] mt-1 ${isCeilingExceeded ? 'text-destructive font-semibold' : 'text-emerald-600'}`}>
                    {isCeilingExceeded ? `> $${calcMaxFee} limit (Exceeds ceiling -> Escrow)` : `<= $${calcMaxFee} limit (Passes to Layer 3)`}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-border bg-card">
                  <p className="text-[10px] font-mono text-muted-foreground">LAYER 3 & 4: ABSORPTION</p>
                  <p className="text-base font-bold text-foreground mt-1">
                    {isEscrow ? 'Escrow Review' : 'Journal Write-off'}
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    {isEscrow ? 'Drafts Vendor Discrepancy Inquiry' : 'Auto-credited to Bank Fee Expense'}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* ========================================================================= */}
          {/* SECTION 3: REST API REFERENCE                                             */}
          {/* ========================================================================= */}
          <Card className="border-border shadow-xs">
            <CardHeader className="p-5 sm:p-6 border-b">
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Terminal className="h-4 w-4 text-indigo-600" />
                <span>REST API Code Reference</span>
              </CardTitle>
              <CardDescription className="text-xs mt-1">
                Programmatic endpoints for executing autonomous runs and auditing reconciliations.
              </CardDescription>
            </CardHeader>

            <CardContent className="p-5 sm:p-6 space-y-4">
              <div className="rounded-xl border border-border bg-slate-950 text-slate-100 p-4 font-mono text-xs space-y-2">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="bg-emerald-500/20 text-emerald-400 border-emerald-500/40 text-[10px]">
                      POST
                    </Badge>
                    <span className="text-slate-300">/api/reconcile/run</span>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      copyToClipboard(
                        `curl -X POST http://localhost:8000/api/reconcile/run \\\n  -H "Authorization: Bearer <YOUR_TOKEN>" \\\n  -H "Content-Type: application/json" \\\n  -d '{"allowed_bank_fee_percentage": 5.0, "max_allowed_bank_fee": 100.0}'`,
                        'api_run'
                      )
                    }
                    className="h-7 text-xs text-slate-400 hover:text-white"
                  >
                    {copiedCodeId === 'api_run' ? <Check className="h-3.5 w-3.5 text-emerald-400 mr-1" /> : <Copy className="h-3.5 w-3.5 mr-1" />}
                    <span>{copiedCodeId === 'api_run' ? 'Copied' : 'Copy'}</span>
                  </Button>
                </div>
                <pre className="text-slate-300 overflow-x-auto">
{`curl -X POST http://localhost:8000/api/reconcile/run \\
  -H "Authorization: Bearer <YOUR_TOKEN>" \\
  -H "Content-Type: application/json" \\
  -d '{
    "max_iterations": 15,
    "allowed_bank_fee_percentage": 5.0,
    "max_allowed_bank_fee": 100.0,
    "special_instructions": "Allow standard payment processor fees up to $50"
  }'`}
                </pre>
              </div>

              <div className="rounded-xl border border-border bg-slate-950 text-slate-100 p-4 font-mono text-xs space-y-2">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="bg-blue-500/20 text-blue-400 border-blue-500/40 text-[10px]">
                      GET
                    </Badge>
                    <span className="text-slate-300">/api/reconciliation/audit</span>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      copyToClipboard(
                        `curl -X GET http://localhost:8000/api/reconciliation/audit \\\n  -H "Authorization: Bearer <YOUR_TOKEN>"`,
                        'api_audit'
                      )
                    }
                    className="h-7 text-xs text-slate-400 hover:text-white"
                  >
                    {copiedCodeId === 'api_audit' ? <Check className="h-3.5 w-3.5 text-emerald-400 mr-1" /> : <Copy className="h-3.5 w-3.5 mr-1" />}
                    <span>{copiedCodeId === 'api_audit' ? 'Copied' : 'Copy'}</span>
                  </Button>
                </div>
                <pre className="text-slate-300 overflow-x-auto">
{`curl -X GET http://localhost:8000/api/reconciliation/audit \\
  -H "Authorization: Bearer <YOUR_TOKEN>"`}
                </pre>
              </div>
            </CardContent>
          </Card>
        </main>
      </div>
    </div>
  )
}
