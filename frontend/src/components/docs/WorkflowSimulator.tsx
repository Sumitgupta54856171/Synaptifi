import { useState, useEffect } from 'react'
import {
  Sparkles,
  Pause,
  Play,
  RotateCcw,
  Database,
  Sliders,
  Split,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DOCS_SCENARIOS } from './docsData'

export function WorkflowSimulator() {
  const [activeStage, setActiveStage] = useState<number>(0)
  const [isPlaying, setIsPlaying] = useState<boolean>(true)
  const [selectedScenario, setSelectedScenario] = useState<'shortfall' | 'clean' | 'split' | 'duplicate'>('shortfall')

  // Animation ticker for interactive visual pipeline
  useEffect(() => {
    if (!isPlaying) return
    const interval = setInterval(() => {
      setActiveStage((prev) => (prev + 1) % 5)
    }, 2800)
    return () => clearInterval(interval)
  }, [isPlaying])

  const scenario = DOCS_SCENARIOS[selectedScenario]

  return (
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
              {DOCS_SCENARIOS[scKey].name}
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
              Vendor: {scenario.invoice.vendor}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="bg-card p-3 rounded-lg border border-border">
              <span className="text-[10px] text-muted-foreground font-mono">INVOICE</span>
              <p className="font-bold text-foreground mt-0.5">{scenario.invoice.invoiceNo}</p>
              <p className="text-muted-foreground">${scenario.invoice.amount.toLocaleString()}</p>
            </div>
            <div className="bg-card p-3 rounded-lg border border-border">
              <span className="text-[10px] text-muted-foreground font-mono">BANK RECORD</span>
              <p className="font-bold text-foreground mt-0.5">{scenario.bank.desc}</p>
              <p className="text-muted-foreground">${scenario.bank.amount.toLocaleString()}</p>
            </div>
            <div className="bg-card p-3 rounded-lg border border-border">
              <span className="text-[10px] text-muted-foreground font-mono">ACTION OUTCOME</span>
              <p className="font-bold font-mono text-indigo-600 dark:text-indigo-400 mt-0.5">
                {activeStage === 4 ? scenario.decision : 'EVALUATING RULES...'}
              </p>
              <p className="text-[10px] text-muted-foreground">
                {activeStage === 4 ? 'Pipeline execution complete' : 'Sub-agents validating ledger constraints'}
              </p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
