import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts'
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  type ChartConfig,
} from '@/components/ui/chart'
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from '@/components/ui/card'
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  Search,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Flame,
  FileQuestion,
  Landmark,
  FileText,
  ArrowRight,
  Loader2,
  X,
  History,
  Calendar,
  DollarSign,
  HelpCircle,
  ExternalLink,
  ChevronRight,
  BarChart3,
  PieChart as PieChartIcon,
  LayoutGrid,
} from 'lucide-react'
import {
  queryAISearch,
  fetchSearchSuggestions,
} from '../services/api'
import type {
  AISearchQueryResponse,
  AISearchInvoiceItem,
  AISearchTransactionItem,
} from '../types'
import { toast } from 'sonner'

export function FindInvoicePage() {
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<AISearchQueryResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'all' | 'invoices' | 'ledger' | 'charts' | 'report'>('all')
  const [suggestions, setSuggestions] = useState<string[]>([
    'Transaction ID 11 details & bank ledger match',
    'TXN-11 bank ledger record',
    'Acme Supplies 2026-09-15 payment kitni hai aur kya sabhi approved hai ya nahi ya fire invoice hai ya nahi',
    'Google vendor ki pending invoices kitni hai aur koi fire invoice hai ya nahi?',
    'AWS total payment kitni hai aur kya sabhi approved hai?',
    'Kya koi exception ya unapproved invoice bachi hai?',
    'Total unpaid amount kitna hai aur kaunse transactions unmatched hain?',
  ])
  const [history, setHistory] = useState<Array<{ query: string; timestamp: string }>>([])
  const [expandedInvoiceId, setExpandedInvoiceId] = useState<number | null>(null)

  // Load backend suggestions on mount
  useEffect(() => {
    let mounted = true
    async function loadSuggestions() {
      try {
        const data = await fetchSearchSuggestions()
        if (mounted && data && data.length > 0) {
          setSuggestions(data)
        }
      } catch {
        // Keep initial fallback suggestions
      }
    }
    loadSuggestions()
    return () => {
      mounted = false
    }
  }, [])

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val)

  const handleSearch = async (searchQuery?: string) => {
    const q = (searchQuery ?? query).trim()
    if (!q) return

    setLoading(true)
    setError(null)

    try {
      const resp = await queryAISearch(q)
      setResult(resp)
      setHistory((prev) => [
        { query: q, timestamp: new Date().toLocaleTimeString() },
        ...prev.filter((item) => item.query !== q).slice(0, 5),
      ])
      const invCount = resp.summary?.total_invoices || 0
      const txCount = resp.matched_transactions?.length || 0
      toast.success('Search Query Resolved', {
        description: `Found ${invCount} invoice(s) & ${txCount} bank ledger transaction(s).`,
      })
    } catch (err: any) {
      const msg = err?.message || 'Failed to execute search. Please try again.'
      setError(msg)
      toast.error('Search Failed', {
        description: msg,
      })
    } finally {
      setLoading(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      handleSearch()
    }
  }

  const selectSuggestion = (s: string) => {
    setQuery(s)
    handleSearch(s)
  }

  // Target transaction spotlight helper
  const searchedTxId = result?.summary?.searched_transaction_id
  const targetTx: AISearchTransactionItem | null =
    result?.matched_transactions && result.matched_transactions.length > 0
      ? searchedTxId
        ? result.matched_transactions.find((tx) => tx.id === searchedTxId) ||
          result.matched_transactions.find((tx) => tx.matched_invoice_id === searchedTxId) ||
          result.matched_transactions.find((tx) => tx.reference_id?.includes(String(searchedTxId))) ||
          result.matched_transactions[0]
        : result.matched_transactions.length === 1 || (result.invoices && result.invoices.length === 0)
        ? result.matched_transactions[0]
        : null
      : null

  // Prepare chart data from result
  const statusPieData = result
    ? [
        { name: 'Approved & Paid', count: result.summary.approved_count, color: '#10b981' },
        { name: 'Pending Approval', count: result.summary.pending_count, color: '#f59e0b' },
        { name: 'Fire / Exceptions', count: result.summary.exception_count, color: '#ef4444' },
        { name: 'Rejected', count: result.summary.rejected_count, color: '#64748b' },
      ].filter((item) => item.count > 0)
    : []

  const amountBarData = result
    ? (result.invoices || []).slice(0, 15).map((inv) => ({
        name: inv.invoice_number || ('INV-' + String(inv.id).padStart(4, '0')),
        amount: inv.amount,
        vendor: inv.vendor_name,
        status: inv.status,
        dueDate: inv.due_date,
        fill:
          inv.status === 'paid'
            ? '#10b981'
            : inv.status === 'exception_human_review'
            ? '#ef4444'
            : '#f59e0b',
      }))
    : []

  const statusPieChartConfig = {
    'Approved & Paid': { label: 'Approved & Paid', color: '#10b981' },
    'Pending Approval': { label: 'Pending Approval', color: '#f59e0b' },
    'Fire / Exceptions': { label: 'Exceptions', color: '#ef4444' },
    'Rejected': { label: 'Rejected', color: '#64748b' },
  } satisfies ChartConfig

  const amountBarChartConfig = {
    amount: { label: 'Amount ($)', color: '#3b82f6' },
  } satisfies ChartConfig

  return (
    <div className="space-y-6">
      {/* Top Banner Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-border/40 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-xl bg-purple-600/10 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
                Search & Financial Intelligence
                <Badge
                  variant="outline"
                  className="bg-purple-50 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300 border-purple-200 dark:border-purple-800"
                >
                  Invoices &amp; Bank Ledger
                </Badge>
              </h1>
              <p className="text-sm text-muted-foreground">
                Universal search across Invoices and Bank Ledger transactions (e.g. Transaction ID 11, TXN-11, #11), vendors, and AI reconciliation intel.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Badge variant="secondary" className="font-normal text-xs py-1 px-2.5 flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            Universal Search Online
          </Badge>
        </div>
      </div>

      {/* Prominent AI Search Input Box */}
      <Card className="border-border/60 shadow-sm bg-gradient-to-b from-background to-muted/20">
        <CardContent className="p-5 space-y-4">
          <div className="relative flex items-center">
            <Search className="absolute left-4 h-5 w-5 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Search by transaction ID (#11, TXN-11), invoice number, vendor, or natural language query..."
              className="h-14 pl-12 pr-28 text-sm sm:text-base rounded-2xl border-border/80 shadow-xs focus-visible:ring-2 focus-visible:ring-purple-500 bg-background"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-24 text-muted-foreground hover:text-foreground p-1"
                title="Clear input"
              >
                <X className="h-4 w-4" />
              </button>
            )}
            <Button
              type="button"
              disabled={loading || !query.trim()}
              onClick={() => handleSearch()}
              className="absolute right-2 h-10 px-4 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-semibold text-xs shadow-xs"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                  Searching...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 mr-1.5" />
                  Ask AI
                </>
              )}
            </Button>
          </div>

          {/* Quick Prompt Suggestion Pills */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="flex items-center gap-1 font-medium">
                <HelpCircle className="h-3.5 w-3.5 text-purple-500" />
                Suggested Questions (Click to Ask):
              </span>
              {history.length > 0 && (
                <span className="text-[11px] text-muted-foreground">
                  Recent searches saved below
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {suggestions.map((s, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => selectSuggestion(s)}
                  className="text-left text-xs bg-muted/70 hover:bg-purple-50 hover:text-purple-700 dark:hover:bg-purple-950/40 dark:hover:text-purple-300 border border-border/60 rounded-full px-3 py-1.5 transition-all flex items-center gap-1.5"
                >
                  <span>{s}</span>
                  <ChevronRight className="h-3 w-3 opacity-60" />
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Error Banner */}
      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm flex items-center gap-3">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <p className="font-medium">{error}</p>
        </div>
      )}

      {/* Active Search Result */}
      {result && (
        <div className="space-y-6 animate-in fade-in duration-300">
          {/* Executive Spotlight Card when a specific transaction or ledger item is searched */}
          {targetTx && (
            <Card className="border-emerald-500/40 bg-gradient-to-br from-emerald-500/10 via-card to-background shadow-md overflow-hidden animate-in fade-in duration-300">
              <CardHeader className="py-3 px-5 bg-emerald-500/15 border-b border-emerald-500/25">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="h-9 w-9 rounded-xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold shadow-2xs">
                      <Landmark className="h-5 w-5" />
                    </div>
                    <div>
                      <CardTitle className="text-base font-bold flex items-center gap-2 text-foreground">
                        Bank Ledger Transaction #{targetTx.id} Spotlight
                        <Badge
                          variant="outline"
                          className="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800 text-[11px] font-semibold"
                        >
                          {targetTx.is_matched ? 'Reconciled & Matched' : 'Available Deposit'}
                        </Badge>
                      </CardTitle>
                      <p className="text-xs text-muted-foreground">
                        {searchedTxId
                          ? `Identified for transaction query #${searchedTxId}`
                          : 'Top matching bank ledger record'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link to="/ledger">
                      <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5 border-border/80 hover:bg-muted">
                        <Landmark className="h-3.5 w-3.5 text-emerald-500" />
                        View in Ledger
                      </Button>
                    </Link>
                    {targetTx.matched_invoice_id && (
                      <Link to="/invoices">
                        <Button variant="secondary" size="sm" className="h-8 text-xs gap-1.5 hover:bg-muted">
                          <FileText className="h-3.5 w-3.5 text-blue-500" />
                          View Invoices
                        </Button>
                      </Link>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Left Column: Bank Transaction Details */}
                  <div className="p-4 rounded-xl bg-background border border-border/70 space-y-3 shadow-2xs">
                    <div className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <Landmark className="h-3.5 w-3.5 text-emerald-500" />
                        Bank Ledger Deposit
                      </span>
                      <span className="font-mono text-foreground font-semibold">TXN #{targetTx.id}</span>
                    </div>

                    <div className="flex items-baseline justify-between pt-1">
                      <span className="text-xs text-muted-foreground">Settled Amount</span>
                      <span className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(targetTx.received_amount)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-2 text-xs border-t border-border/50">
                      <div>
                        <span className="text-muted-foreground block text-[11px]">Reference / Code</span>
                        <span className="font-mono font-semibold text-foreground text-xs">
                          {targetTx.reference_id || `TXN-${targetTx.id}`}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block text-[11px]">Transaction Date</span>
                        <span className="font-mono font-semibold text-foreground text-xs flex items-center gap-1">
                          <Calendar className="h-3 w-3 text-muted-foreground" />
                          {targetTx.transaction_date || '—'}
                        </span>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-border/50 text-xs">
                      <span className="text-muted-foreground block text-[11px]">Bank Description / Narrative</span>
                      <p className="font-medium text-foreground mt-0.5 leading-snug">
                        {targetTx.description}
                      </p>
                    </div>
                  </div>

                  {/* Right Column: Linked Invoice Details */}
                  <div className="p-4 rounded-xl bg-background border border-border/70 space-y-3 shadow-2xs">
                    <div className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <FileText className="h-3.5 w-3.5 text-blue-500" />
                        Linked Invoice Information
                      </span>
                      {targetTx.is_matched ? (
                        <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 text-[10px]">
                          Reconciled
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-amber-600 dark:text-amber-400 border-amber-500/30 text-[10px]">
                          Available
                        </Badge>
                      )}
                    </div>

                    {targetTx.matched_invoice_id || targetTx.matched_invoice_vendor ? (
                      <>
                        <div className="flex items-baseline justify-between pt-1">
                          <span className="text-xs text-muted-foreground">Invoice Reference</span>
                          <span className="text-base font-bold font-mono text-foreground">
                            {targetTx.matched_invoice_id ? `INV-${String(targetTx.matched_invoice_id).padStart(4, '0')}` : 'Matched'}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-3 pt-2 text-xs border-t border-border/50">
                          <div>
                            <span className="text-muted-foreground block text-[11px]">Vendor Name</span>
                            <span className="font-semibold text-foreground text-xs">
                              {targetTx.matched_invoice_vendor || 'Linked Vendor'}
                            </span>
                          </div>
                          <div>
                            <span className="text-muted-foreground block text-[11px]">Invoice Amount</span>
                            <span className="font-mono font-semibold text-foreground text-xs">
                              {formatCurrency(targetTx.matched_invoice_amount ?? targetTx.received_amount)}
                            </span>
                          </div>
                        </div>

                        <div className="pt-2 border-t border-border/50 flex items-center justify-between text-xs">
                          <span className="text-muted-foreground text-[11px]">Invoice Status</span>
                          <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 text-[11px] font-semibold">
                            {(targetTx.matched_invoice_status || 'Paid').toUpperCase()}
                          </Badge>
                        </div>
                      </>
                    ) : (
                      <div className="space-y-3 pt-1">
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          This bank ledger transaction is currently open as an available match and can be reconciled in the review queue.
                        </p>
                        <div className="pt-2">
                          <Link to="/reconciliation">
                            <Button size="sm" className="h-8 text-xs bg-purple-600 hover:bg-purple-700 text-white w-full">
                              Match in AI Reconciliation Queue
                            </Button>
                          </Link>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Key Metric KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* 1. Invoice Existence */}
            <Card className="border-border/60">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Invoice Status
                  </span>
                  {result.summary.has_matching_invoice ? (
                    <FileText className="h-4 w-4 text-emerald-500" />
                  ) : (
                    <FileQuestion className="h-4 w-4 text-rose-500" />
                  )}
                </div>
                <div className="mt-2">
                  <div className="text-xl font-bold text-foreground flex items-center gap-2">
                    {result.summary.has_matching_invoice ? (
                      <>
                        <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                        {result.summary.total_invoices} Invoice(s) Found
                      </>
                    ) : (
                      <>
                        <X className="h-5 w-5 text-rose-500" />
                        No Invoices Found
                      </>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {result.extracted_entities.vendor_name
                      ? `Vendor: ${result.extracted_entities.vendor_name}`
                      : 'Across all vendors'}
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* 2. Bank Ledger Records */}
            <Card className="border-border/60">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    {targetTx ? 'Ledger Record' : 'Bank Ledger'}
                  </span>
                  <Landmark className="h-4 w-4 text-emerald-500" />
                </div>
                <div className="mt-2">
                  <div className="text-xl font-bold text-foreground flex items-center gap-2">
                    {targetTx ? (
                      <span className="font-mono text-emerald-600 dark:text-emerald-400">
                        #{targetTx.id} {targetTx.reference_id ? `(${targetTx.reference_id})` : ''}
                      </span>
                    ) : (
                      <span>{result.matched_transactions?.length || 0} Ledger Records</span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {targetTx
                      ? `${result.matched_transactions?.length || 1} Total Ledger Match(es)`
                      : `${result.summary.matched_transactions_count || 0} Reconciled, ${result.summary.unmatched_transactions_count || 0} Available`}
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* 3. Payment Amount */}
            <Card className="border-border/60">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Payment Volume
                  </span>
                  <DollarSign className="h-4 w-4 text-blue-500" />
                </div>
                <div className="mt-2">
                  <div className="text-xl font-bold text-blue-600 dark:text-blue-400 font-mono">
                    {formatCurrency(result.summary.total_amount > 0 ? result.summary.total_amount : (result.summary.total_transaction_amount || 0))}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Paid: {formatCurrency(result.summary.paid_amount)} | Due: {formatCurrency(result.summary.pending_amount)}
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* 4. Fire / Discrepancy Invoices */}
            <Card className="border-border/60">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Fire Invoice Alert
                  </span>
                  <Flame
                    className={`h-4 w-4 ${
                      result.summary.has_exceptions_or_flags
                        ? 'text-rose-500 animate-bounce'
                        : 'text-muted-foreground'
                    }`}
                  />
                </div>
                <div className="mt-2">
                  <div className="text-lg font-bold flex items-center gap-2">
                    {result.summary.has_exceptions_or_flags ? (
                      <span className="text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                        <Flame className="h-5 w-5" />
                        {result.summary.exception_count + result.summary.rejected_count} Fire/Flagged!
                      </span>
                    ) : (
                      <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                        <CheckCircle2 className="h-5 w-5" />
                        0 Fire Invoices
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {result.summary.has_exceptions_or_flags
                      ? 'Action needed in Human Review queue'
                      : 'No discrepancy or hold detected'}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* View Mode Toggle Bar */}
          <div className="flex items-center justify-between border-b border-border/50 pb-3 overflow-hidden">
            <div className="flex items-center gap-1 p-1 bg-muted rounded-xl border border-border/60 text-xs overflow-x-auto max-w-full">
              <button
                type="button"
                onClick={() => setActiveTab('all')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition ${
                  activeTab === 'all'
                    ? 'bg-background text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Combined View
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('invoices')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition ${
                  activeTab === 'invoices'
                    ? 'bg-background text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                Invoices ({result.invoices.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('ledger')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition ${
                  activeTab === 'ledger'
                    ? 'bg-background text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Landmark className="h-3.5 w-3.5 text-emerald-500" />
                Bank Ledger ({result.matched_transactions?.length || 0})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('charts')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition ${
                  activeTab === 'charts'
                    ? 'bg-background text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5" />
                Financial Charts
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('report')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition ${
                  activeTab === 'report'
                    ? 'bg-background text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 text-purple-500" />
                AI Report
              </button>
            </div>

            <span className="text-xs text-muted-foreground hidden sm:block">
              {result.invoices.length} invoices &bull; {result.matched_transactions?.length || 0} ledger records
            </span>
          </div>

          {/* Interactive Financial Charts Section */}
          {(activeTab === 'all' || activeTab === 'charts') && result.invoices.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Chart 1: Status Distribution (Donut Chart) */}
              <Card className="border-border/60 shadow-xs">
                <CardHeader className="py-3 px-5 border-b border-border/40">
                  <CardTitle className="text-sm font-semibold flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <PieChartIcon className="h-4 w-4 text-purple-600" />
                      Approval & Reconciliation Status
                    </span>
                    <span className="text-xs font-normal text-muted-foreground font-mono">
                      {result.summary.total_invoices} Invoices
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-4">
                  <div className="h-64 w-full">
                    <ChartContainer config={statusPieChartConfig} className="h-full w-full aspect-auto">
                      <PieChart>
                        <Pie
                          data={statusPieData}
                          dataKey="count"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={55}
                          outerRadius={85}
                          paddingAngle={4}
                        >
                          {statusPieData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <ChartTooltip
                          content={
                            <ChartTooltipContent
                              nameKey="name"
                              formatter={(value, name) => (
                                <div className="flex items-center gap-1.5 font-medium">
                                  <span>{name}:</span>
                                  <span className="font-mono">
                                    {value} invoice(s) ({((Number(value) / result.summary.total_invoices) * 100).toFixed(1)}%)
                                  </span>
                                </div>
                              )}
                            />
                          }
                        />
                        <ChartLegend content={<ChartLegendContent nameKey="name" />} />
                      </PieChart>
                    </ChartContainer>
                  </div>
                </CardContent>
              </Card>

              {/* Chart 2: Invoice-wise Amount Distribution (Bar Chart) */}
              <Card className="border-border/60 shadow-xs">
                <CardHeader className="py-3 px-5 border-b border-border/40">
                  <CardTitle className="text-sm font-semibold flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <BarChart3 className="h-4 w-4 text-blue-600" />
                      Invoice-wise Payment Breakdown ($)
                    </span>
                    <span className="text-xs font-normal text-muted-foreground font-mono">
                      Total: {formatCurrency(result.summary.total_amount)}
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-4">
                  <div className="h-64 w-full">
                    <ChartContainer config={amountBarChartConfig} className="h-full w-full aspect-auto">
                      <BarChart data={amountBarData} margin={{ top: 10, right: 10, left: 10, bottom: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                        <XAxis
                          dataKey="name"
                          tick={{ fontSize: 11 }}
                          interval={0}
                          tickLine={false}
                        />
                        <YAxis
                          tick={{ fontSize: 11 }}
                          tickFormatter={(val) => `$${val}`}
                          width={60}
                        />
                        <ChartTooltip
                          content={
                            <ChartTooltipContent
                              formatter={(value, _name, item) => (
                                <div className="flex flex-col gap-0.5">
                                  <span className="font-mono font-bold text-foreground">
                                    {formatCurrency(Number(value))}
                                  </span>
                                  <span className="text-[10px] text-muted-foreground">
                                    {item?.payload?.name} ({item?.payload?.vendor}) &bull; {item?.payload?.status?.toUpperCase()}
                                  </span>
                                </div>
                              )}
                            />
                          }
                        />
                        <Bar dataKey="amount" radius={[6, 6, 0, 0]}>
                          {amountBarData.map((entry, index) => (
                            <Cell key={`bar-${index}`} fill={entry.fill} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ChartContainer>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* AI Synthesized Intelligence Answer Card with ReactMarkdown */}
          {(activeTab === 'all' || activeTab === 'report') && (
            <Card className="border-purple-200 dark:border-purple-900/60 shadow-sm bg-gradient-to-br from-purple-50/40 via-background to-transparent dark:from-purple-950/20">
              <CardHeader className="pb-3 border-b border-border/40">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base font-semibold flex items-center gap-2 text-foreground">
                    <Sparkles className="h-4 w-4 text-purple-600" />
                    AI Agent Financial Verdict & Executive Report
                  </CardTitle>
                  <div className="flex items-center gap-2">
                    {result.extracted_entities.detected_language && (
                      <Badge variant="outline" className="text-[10px] uppercase font-mono">
                        {result.extracted_entities.detected_language}
                      </Badge>
                    )}
                    {result.extracted_entities.target_date && (
                      <Badge variant="secondary" className="text-[10px] font-mono flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {result.extracted_entities.target_date}
                      </Badge>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-5 space-y-4">
                {/* Fully Styled Rich Markdown Parser (Eliminates raw #, *, --- and renders tables perfectly) */}
                <div className="text-foreground text-sm leading-relaxed space-y-2">
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={{
                      h1: ({ node, ...props }) => (
                        <h1
                          className="text-lg font-bold text-foreground mt-4 mb-2 pb-1.5 border-b border-border/60 flex items-center gap-2 text-purple-900 dark:text-purple-200"
                          {...props}
                        />
                      ),
                      h2: ({ node, ...props }) => (
                        <h2
                          className="text-base font-semibold text-foreground mt-4 mb-2 flex items-center gap-1.5 text-indigo-900 dark:text-indigo-200"
                          {...props}
                        />
                      ),
                      h3: ({ node, ...props }) => (
                        <h3 className="text-sm font-semibold text-foreground mt-3 mb-1.5" {...props} />
                      ),
                      p: ({ node, ...props }) => (
                        <p className="text-sm text-foreground/90 leading-relaxed my-1.5" {...props} />
                      ),
                      ul: ({ node, ...props }) => (
                        <ul className="list-disc list-inside space-y-1 my-2 text-sm text-foreground/90 pl-1" {...props} />
                      ),
                      ol: ({ node, ...props }) => (
                        <ol className="list-decimal list-inside space-y-1 my-2 text-sm text-foreground/90 pl-1" {...props} />
                      ),
                      li: ({ node, ...props }) => <li className="text-sm leading-relaxed" {...props} />,
                      blockquote: ({ node, ...props }) => (
                        <blockquote
                          className="border-l-4 border-purple-500 bg-purple-500/10 dark:bg-purple-950/30 p-3.5 my-3 rounded-r-xl text-sm italic text-foreground shadow-2xs"
                          {...props}
                        />
                      ),
                      table: ({ node, ...props }) => (
                        <div className="overflow-x-auto my-3 rounded-xl border border-border/60 shadow-xs bg-card">
                          <table className="w-full text-xs border-collapse" {...props} />
                        </div>
                      ),
                      thead: ({ node, ...props }) => (
                        <thead className="bg-muted/80 border-b border-border/60 text-foreground font-semibold" {...props} />
                      ),
                      tbody: ({ node, ...props }) => (
                        <tbody className="divide-y divide-border/40 bg-background/50" {...props} />
                      ),
                      tr: ({ node, ...props }) => (
                        <tr className="hover:bg-muted/30 transition-colors" {...props} />
                      ),
                      th: ({ node, ...props }) => (
                        <th className="px-3.5 py-2.5 text-left font-semibold text-muted-foreground uppercase tracking-wider text-[11px]" {...props} />
                      ),
                      td: ({ node, ...props }) => (
                        <td className="px-3.5 py-2 text-foreground font-normal whitespace-nowrap" {...props} />
                      ),
                      hr: ({ node, ...props }) => <hr className="my-4 border-border/50" {...props} />,
                      strong: ({ node, ...props }) => (
                        <strong className="font-semibold text-foreground" {...props} />
                      ),
                      code: ({ node, ...props }) => (
                        <code className="bg-muted px-1.5 py-0.5 rounded text-[11px] font-mono text-foreground" {...props} />
                      ),
                    }}
                  >
                    {result.ai_answer}
                  </ReactMarkdown>
                </div>

                {/* Contextual Follow-up Pills */}
                {result.suggested_followups && result.suggested_followups.length > 0 && (
                  <div className="pt-3 border-t border-border/40 space-y-2">
                    <p className="text-xs font-semibold text-muted-foreground flex items-center gap-1">
                      <ArrowRight className="h-3.5 w-3.5 text-purple-500" />
                      Suggested Follow-up Inquiries:
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {result.suggested_followups.map((followup, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => selectSuggestion(followup)}
                          className="text-xs bg-background hover:bg-purple-50 hover:text-purple-700 dark:hover:bg-purple-950/50 dark:hover:text-purple-300 border border-border/80 rounded-lg px-3 py-1.5 transition text-left shadow-2xs"
                        >
                          {followup}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Detailed Invoices Table */}
          {(activeTab === 'all' || activeTab === 'invoices') && result.invoices && result.invoices.length > 0 && (
            <Card className="border-border/60 shadow-xs">
              <CardHeader className="py-3 px-5 border-b border-border/40">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <FileText className="h-4 w-4 text-primary" />
                    Matching Invoice Records ({result.invoices.length})
                  </CardTitle>
                  <Link
                    to="/invoices"
                    className="text-xs text-primary font-medium hover:underline flex items-center gap-1"
                  >
                    Manage Invoices <ExternalLink className="h-3 w-3" />
                  </Link>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader className="bg-muted/40 text-xs">
                      <TableRow>
                        <TableHead className="w-24 text-center">Invoice #</TableHead>
                        <TableHead>Vendor Name</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                        <TableHead>Due Date</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Matched Ledger</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody className="text-xs">
                      {result.invoices.map((inv: AISearchInvoiceItem) => {
                        const isExpanded = expandedInvoiceId === inv.id
                        return (
                          <React.Fragment key={inv.id}>
                            <TableRow className="hover:bg-muted/30">
                              <TableCell className="text-center font-mono font-medium text-foreground">
                                {inv.invoice_number || ('INV-' + String(inv.id).padStart(4, '0'))}
                              </TableCell>
                              <TableCell className="font-semibold text-foreground">
                                {inv.vendor_name}
                              </TableCell>
                              <TableCell className="text-right font-mono font-medium text-emerald-600 dark:text-emerald-400">
                                {formatCurrency(inv.amount)}
                              </TableCell>
                              <TableCell className="font-mono text-muted-foreground">
                                {inv.due_date}
                              </TableCell>
                              <TableCell>
                                {inv.status === 'paid' && (
                                  <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30">
                                    Approved & Paid
                                  </Badge>
                                )}
                                {inv.status === 'pending' && (
                                  <Badge variant="outline" className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30">
                                    Pending Approval
                                  </Badge>
                                )}
                                {inv.status === 'exception_human_review' && (
                                  <Badge className="bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30 flex items-center gap-1 w-fit">
                                    <Flame className="h-3 w-3" />
                                    Fire / Exception
                                  </Badge>
                                )}
                                {inv.status === 'rejected' && (
                                  <Badge variant="secondary" className="text-muted-foreground">
                                    Rejected
                                  </Badge>
                                )}
                              </TableCell>
                              <TableCell className="font-mono text-[11px]">
                                {inv.matched_ledger_id ? (
                                  <span className="text-emerald-600 font-medium">
                                    TXN-{String(inv.matched_ledger_id).padStart(4, '0')}
                                  </span>
                                ) : (
                                  <span className="text-muted-foreground">Unmatched</span>
                                )}
                              </TableCell>
                              <TableCell className="text-right">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 text-xs"
                                  onClick={() => setExpandedInvoiceId(isExpanded ? null : inv.id)}
                                >
                                  {isExpanded ? 'Hide Details' : 'View Audit'}
                                </Button>
                              </TableCell>
                            </TableRow>

                            {/* Expanded Audit Row */}
                            {isExpanded && (
                              <TableRow className="bg-muted/20">
                                <TableCell colSpan={7} className="p-4 space-y-2">
                                  <div className="text-xs space-y-1 bg-background p-3 rounded-lg border border-border/60">
                                    <p className="font-semibold text-foreground">
                                      AI Reasoning & Resolution Trail:
                                    </p>
                                    <p className="text-muted-foreground">
                                      {inv.reasoning || inv.resolution_notes || 'Standard automated reconciliation.'}
                                    </p>
                                    {inv.vendor_email && (
                                      <p className="text-[11px] text-muted-foreground">
                                        Vendor Contact: <span className="font-mono text-foreground">{inv.vendor_email}</span>
                                      </p>
                                    )}
                                  </div>
                                </TableCell>
                              </TableRow>
                            )}
                          </React.Fragment>
                        )
                      })}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Associated Bank Ledger Transactions */}
          {(activeTab === 'all' || activeTab === 'ledger') && result.matched_transactions && result.matched_transactions.length > 0 && (
            <Card className="border-border/60 shadow-xs">
              <CardHeader className="py-3 px-5 border-b border-border/40">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <Landmark className="h-4 w-4 text-emerald-500" />
                    Bank Ledger Transactions ({result.matched_transactions.length})
                  </CardTitle>
                  <Link
                    to="/ledger"
                    className="text-xs text-primary font-medium hover:underline flex items-center gap-1"
                  >
                    View All in Ledger <ExternalLink className="h-3 w-3" />
                  </Link>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader className="bg-muted/40 text-xs">
                      <TableRow>
                        <TableHead className="w-28">Txn # / Ref</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead className="text-right">Received Amount</TableHead>
                        <TableHead>Description / Narrative</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Linked Invoice</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody className="text-xs">
                      {result.matched_transactions.map((tx: AISearchTransactionItem) => {
                        const isQueryTarget = targetTx?.id === tx.id
                        return (
                          <TableRow
                            key={tx.id}
                            className={`hover:bg-muted/30 transition-colors ${
                              isQueryTarget ? 'bg-emerald-500/5 dark:bg-emerald-950/20 font-medium' : ''
                            }`}
                          >
                            <TableCell>
                              <div className="flex flex-col">
                                <span className="font-mono font-bold text-foreground flex items-center gap-1">
                                  #{tx.id}
                                  {isQueryTarget && (
                                    <Badge className="bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-none text-[9px] px-1 py-0 h-4">
                                      Match
                                    </Badge>
                                  )}
                                </span>
                                <span className="font-mono text-[11px] text-muted-foreground">
                                  {tx.reference_id || `TXN-${tx.id}`}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell className="font-mono whitespace-nowrap">
                              {tx.transaction_date}
                            </TableCell>
                            <TableCell className="text-right font-mono font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                              {formatCurrency(tx.received_amount)}
                            </TableCell>
                            <TableCell className="max-w-[260px] truncate text-foreground" title={tx.description}>
                              {tx.description}
                            </TableCell>
                            <TableCell>
                              {tx.is_matched ? (
                                <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 whitespace-nowrap">
                                  Reconciled
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="text-amber-600 dark:text-amber-400 border-amber-500/30 whitespace-nowrap">
                                  Available Match
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell>
                              {tx.matched_invoice_id || tx.matched_invoice_vendor ? (
                                <div className="flex flex-col text-[11px]">
                                  <span className="font-mono font-semibold text-foreground">
                                    {tx.matched_invoice_id ? `INV-${String(tx.matched_invoice_id).padStart(4, '0')}` : 'Matched'}
                                  </span>
                                  <span className="text-muted-foreground truncate max-w-[150px]">
                                    {tx.matched_invoice_vendor || 'Linked'} &bull; {tx.matched_invoice_amount ? formatCurrency(tx.matched_invoice_amount) : ''}
                                  </span>
                                </div>
                              ) : (
                                <span className="text-muted-foreground text-[11px] italic">Unallocated deposit</span>
                              )}
                            </TableCell>
                            <TableCell className="text-right whitespace-nowrap">
                              <Link to="/ledger">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 text-xs gap-1"
                                >
                                  View <ExternalLink className="h-3 w-3" />
                                </Button>
                              </Link>
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Query History in Session */}
      {history.length > 0 && (
        <Card className="border-border/40 bg-muted/20">
          <CardContent className="p-4 flex items-center justify-between text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4" />
              <span>Recent Queries in Session:</span>
              <div className="flex flex-wrap gap-2 ml-2">
                {history.map((h, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => selectSuggestion(h.query)}
                    className="bg-background px-2.5 py-1 rounded-md border border-border/60 hover:text-foreground truncate max-w-[220px]"
                    title={h.query}
                  >
                    {h.query}
                  </button>
                ))}
              </div>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 text-xs text-muted-foreground hover:text-rose-500"
              onClick={() => setHistory([])}
            >
              Clear
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
