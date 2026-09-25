import React from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  RefreshCw,
  TrendingUp,
  FileText,
  Bot,
  ArrowRight,
} from 'lucide-react'

interface DashboardHeaderProps {
  loading: boolean
  onRefresh: () => void
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  loading,
  onRefresh,
}) => {
  return (
    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-2 border-b border-border/60">
      <div className="space-y-1">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground">
            Executive Financial Command Center
          </h1>
          <Badge variant="outline" className="text-[10px] font-medium border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Live Telemetry
          </Badge>
        </div>
        <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl">
          Autonomous multi-way reconciliation, cash flow velocity, and audit compliance monitoring.
        </p>
      </div>

      <div className="flex items-center gap-2 flex-wrap mt-2 lg:mt-0">
        <Button
          variant="outline"
          size="sm"
          onClick={onRefresh}
          disabled={loading}
          className="border-border text-foreground hover:bg-muted text-xs h-9 px-3 gap-1.5 cursor-pointer"
          title="Refresh analytics telemetry"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">Refresh</span>
        </Button>

        <Link to="/cash-flow">
          <Button
            variant="outline"
            size="sm"
            className="border-border text-foreground hover:bg-muted text-xs h-9 px-3 gap-1.5 cursor-pointer"
          >
            <TrendingUp className="h-3.5 w-3.5 text-cyan-500" />
            <span className="hidden sm:inline">Cash Flow</span>
          </Button>
        </Link>

        <Link to="/invoices">
          <Button
            variant="outline"
            size="sm"
            className="border-border text-foreground hover:bg-muted text-xs h-9 px-3 gap-1.5 cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="hidden sm:inline">Invoices</span>
          </Button>
        </Link>

        <Link to="/reconciliation">
          <Button
            size="sm"
            className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs h-9 px-3.5 gap-2 shadow-sm shadow-indigo-600/25 cursor-pointer"
          >
            <Bot className="h-4 w-4" />
            <span className="hidden sm:inline">AI Reconciliation</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </Link>
      </div>
    </div>
  )
}
