import { useState, useEffect, useCallback, useMemo } from 'react'
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { toast } from '@/components/ui/sonner'
import {
  Receipt,
  Search,
  Filter,
  RefreshCw,
  FileText,
  DollarSign,
  Percent,
  CheckCircle2,
  Clock,
  Sparkles,
  Trash2,
  Edit,
  SlidersHorizontal,
  Loader2,
} from 'lucide-react'
import {
  fetchTaxInvoices,
  fetchTaxStats,
  applyInvoiceTax,
  removeInvoiceTax,
} from '../services/taxApi'
import type { InvoiceTaxItem, TaxSystemStats, ApplyTaxRequest } from '../types'
import { useLazyLoad } from '../hooks/useLazyLoad'

export function TaxSystemPage() {
  const [invoices, setInvoices] = useState<InvoiceTaxItem[]>([])
  const [stats, setStats] = useState<TaxSystemStats | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [refreshing, setRefreshing] = useState<boolean>(false)

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState<string>('')
  const [taxFilter, setTaxFilter] = useState<'all' | 'tax_only' | 'standard_only'>('all')
  const [taxTypeFilter, setTaxTypeFilter] = useState<string>('all')
  const [invoiceTypeFilter, setInvoiceTypeFilter] = useState<'all' | 'general' | 'payment_terms'>('all')

  // Apply / Edit Tax Modal state
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false)
  const [submittingTax, setSubmittingTax] = useState<boolean>(false)
  const [editingInvoiceId, setEditingInvoiceId] = useState<number | null>(null)
  const [modalInvoiceNumber, setModalInvoiceNumber] = useState<string>('')
  const [modalVendor, setModalVendor] = useState<string>('')
  const [modalSubtotal, setModalSubtotal] = useState<string>('')
  const [modalTaxRate, setModalTaxRate] = useState<string>('18')
  const [modalTaxAmount, setModalTaxAmount] = useState<string>('')
  const [modalTotal, setModalTotal] = useState<string>('')
  const [modalTaxType, setModalTaxType] = useState<string>('GST')

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true)
    } else {
      setLoading(true)
    }

    try {
      const [invData, statsData] = await Promise.all([
        fetchTaxInvoices({ limit: 5000 }),
        fetchTaxStats(),
      ])
      setInvoices(invData)
      setStats(statsData)
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load tax system data')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Recalculate tax amounts in modal when subtotal or tax rate changes
  const handleSubtotalChange = (val: string) => {
    setModalSubtotal(val)
    const numSub = parseFloat(val)
    const numRate = parseFloat(modalTaxRate)
    if (!isNaN(numSub) && numSub >= 0) {
      const taxAmt = !isNaN(numRate) ? Math.round(numSub * (numRate / 100) * 100) / 100 : 0
      setModalTaxAmount(taxAmt.toFixed(2))
      setModalTotal((numSub + taxAmt).toFixed(2))
    }
  }

  const handleTaxRateChange = (val: string) => {
    setModalTaxRate(val)
    const numSub = parseFloat(modalSubtotal)
    const numRate = parseFloat(val)
    if (!isNaN(numSub) && numSub >= 0) {
      const taxAmt = !isNaN(numRate) ? Math.round(numSub * (numRate / 100) * 100) / 100 : 0
      setModalTaxAmount(taxAmt.toFixed(2))
      setModalTotal((numSub + taxAmt).toFixed(2))
    }
  }

  const handleTaxAmountChange = (val: string) => {
    setModalTaxAmount(val)
    const numSub = parseFloat(modalSubtotal)
    const numTax = parseFloat(val)
    if (!isNaN(numSub) && !isNaN(numTax)) {
      setModalTotal((numSub + numTax).toFixed(2))
      if (numSub > 0) {
        setModalTaxRate(((numTax / numSub) * 100).toFixed(1))
      }
    }
  }

  const openApplyTaxModal = (item?: InvoiceTaxItem) => {
    if (item) {
      setEditingInvoiceId(item.invoice_id)
      setModalInvoiceNumber(item.invoice_number || `INV-${item.invoice_id}`)
      setModalVendor(item.vendor_name)
      if (item.tax_applied) {
        setModalSubtotal(item.subtotal.toString())
        setModalTaxRate(item.tax_rate.toString())
        setModalTaxAmount(item.tax_amount.toString())
        setModalTotal(item.total.toString())
        setModalTaxType(item.tax_type || 'GST')
      } else {
        // Pre-fill with item gross total and calculate 18% standard GST
        const gross = item.total || 0
        const sub = Math.round((gross / 1.18) * 100) / 100
        const tax = Math.round((gross - sub) * 100) / 100
        setModalSubtotal(sub.toString())
        setModalTaxRate('18')
        setModalTaxAmount(tax.toString())
        setModalTotal(gross.toString())
        setModalTaxType('GST')
      }
    } else {
      setEditingInvoiceId(null)
      setModalInvoiceNumber('')
      setModalVendor('')
      setModalSubtotal('10000')
      setModalTaxRate('18')
      setModalTaxAmount('1800')
      setModalTotal('11800')
      setModalTaxType('GST')
    }
    setIsModalOpen(true)
  }

  const handleSaveTax = async () => {
    if (!editingInvoiceId) {
      toast.error('Please select an invoice to apply tax to.')
      return
    }

    const sub = parseFloat(modalSubtotal)
    const tax = parseFloat(modalTaxAmount)
    const tot = parseFloat(modalTotal)
    const rate = parseFloat(modalTaxRate)

    if (isNaN(sub) || sub < 0) {
      toast.error('Please enter a valid net subtotal amount.')
      return
    }

    setSubmittingTax(true)
    try {
      const payload: ApplyTaxRequest = {
        subtotal: sub,
        tax_amount: !isNaN(tax) ? tax : undefined,
        total: !isNaN(tot) ? tot : undefined,
        tax_type: modalTaxType.trim() || 'GST',
        tax_rate: !isNaN(rate) ? rate : 18.0,
      }

      await applyInvoiceTax(editingInvoiceId, payload)
      toast.success(`Tax details successfully applied to invoice #${modalInvoiceNumber || editingInvoiceId}!`)
      setIsModalOpen(false)
      await loadData(true)
    } catch (err: any) {
      toast.error(err?.message || 'Failed to apply tax details')
    } finally {
      setSubmittingTax(false)
    }
  }

  const handleRemoveTax = async (item: InvoiceTaxItem) => {
    if (!window.confirm(`Are you sure you want to remove tax breakdown from invoice ${item.invoice_number}?`)) {
      return
    }

    try {
      await removeInvoiceTax(item.invoice_id)
      toast.success(`Tax removed from invoice ${item.invoice_number}. Reverted to standard invoice.`)
      await loadData(true)
    } catch (err: any) {
      toast.error(err?.message || 'Failed to remove tax')
    }
  }

  // Filtered invoices
  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      // Search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase()
        const matchesNum = inv.invoice_number.toLowerCase().includes(q)
        const matchesVendor = inv.vendor_name.toLowerCase().includes(q)
        if (!matchesNum && !matchesVendor) return false
      }

      // Tax Filter
      if (taxFilter === 'tax_only' && !inv.tax_applied) return false
      if (taxFilter === 'standard_only' && inv.tax_applied) return false

      // Tax Type Filter
      if (taxTypeFilter !== 'all') {
        if (!inv.tax_applied) return false
        if (inv.tax_type.toUpperCase() !== taxTypeFilter.toUpperCase()) return false
      }

      // Invoice Type Filter (General vs Payment Terms)
      if (invoiceTypeFilter === 'general' && inv.ai_reconciliation_scheduled) return false
      if (invoiceTypeFilter === 'payment_terms' && !inv.ai_reconciliation_scheduled) return false

      return true
    })
  }, [invoices, searchQuery, taxFilter, taxTypeFilter, invoiceTypeFilter])

  // Scroll-based progressive lazy loading (matching InvoicesPage)
  const {
    visibleItems: visibleInvoices,
    hasMore: hasMoreInvoices,
    isLoadingMore: loadingMoreInvoices,
    sentinelRef: invoicesSentinelRef,
    visibleCount: visibleInvoicesCount,
    totalCount: totalInvoicesCount,
    loadMore: loadMoreInvoices,
    loadAll: loadAllInvoices,
  } = useLazyLoad(filteredInvoices, {
    batchSize: 15,
    stepSize: 10,
    resetKey: `${searchQuery}-${taxFilter}-${taxTypeFilter}-${invoiceTypeFilter}`,
  })

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
    }).format(val || 0)
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Top Banner & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border/40 pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
              <Receipt className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
                Tax System & Compliance
                <Badge variant="outline" className="border-indigo-500/30 text-indigo-600 dark:text-indigo-400 bg-indigo-500/10 font-medium">
                  Subtotal Reconciliation
                </Badge>
              </h1>
              <p className="text-sm text-muted-foreground">
                Automatic tax extraction, net liability matching, and compliance registry for General and Payment Term invoices.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => loadData(true)}
            disabled={refreshing || loading}
            className="gap-2 shadow-xs"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* AI Pre-Reconciliation Net Matching Rule Banner */}
      <Card className="border-indigo-500/20 bg-indigo-50/50 dark:bg-indigo-950/20 shadow-xs">
        <CardContent className="p-4 sm:p-5 flex items-start gap-3.5">
          <div className="p-2 rounded-lg bg-indigo-500/10 dark:bg-indigo-500/30 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
              Automated Subtotal Replacement Rule
              <Badge variant="secondary" className="text-xs bg-indigo-500/10 text-indigo-600 dark:text-indigo-300">
                AI Reconciliation Pre-Hook
              </Badge>
            </h4>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              When an invoice has tax applied (<code className="px-1 py-0.5 rounded bg-muted text-foreground font-mono text-xs">tax_applied = true</code>),
              the autonomous AI agent replaces the gross total amount with the <strong>Net Subtotal</strong> amount prior to bank ledger matching.
              This guarantees that net settlements, bank deposits, and payment term schedules match liabilities accurately without tax-withholding discrepancies.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Tax Accrued */}
        <Card className="shadow-xs hover:border-primary/40 transition-colors">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Total Tax Liability
            </CardTitle>
            <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-500">
              <Percent className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-foreground">
              {stats ? formatCurrency(stats.total_tax_amount) : '$0.00'}
            </div>
            <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                {stats?.average_tax_rate ? `${stats.average_tax_rate}%` : '18.0%'}
              </span>{' '}
              weighted average rate
            </p>
          </CardContent>
        </Card>

        {/* Net Subtotal Volume */}
        <Card className="shadow-xs hover:border-primary/40 transition-colors">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Net Subtotal Volume
            </CardTitle>
            <div className="p-2 rounded-lg bg-blue-500/10 text-blue-500">
              <DollarSign className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-foreground">
              {stats ? formatCurrency(stats.total_subtotal_amount) : '$0.00'}
            </div>
            <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
              <Badge variant="outline" className="text-[10px] py-0 px-1 border-blue-500/30 text-blue-600 dark:text-blue-400">
                Recon Basis
              </Badge>{' '}
              Target for AI Matching
            </p>
          </CardContent>
        </Card>

        {/* Gross Total Volume */}
        <Card className="shadow-xs hover:border-primary/40 transition-colors">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Gross Invoiced Volume
            </CardTitle>
            <div className="p-2 rounded-lg bg-amber-500/10 text-amber-500">
              <FileText className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-foreground">
              {stats ? formatCurrency(stats.total_gross_amount) : '$0.00'}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Total invoiced across all active records
            </p>
          </CardContent>
        </Card>

        {/* Tax Applied Invoices Count */}
        <Card className="shadow-xs hover:border-primary/40 transition-colors">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Tax-Applied Coverage
            </CardTitle>
            <div className="p-2 rounded-lg bg-purple-500/10 text-purple-500">
              <SlidersHorizontal className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-foreground">
              {stats ? stats.tax_applied_count : 0}{' '}
              <span className="text-sm font-normal text-muted-foreground">
                / {stats ? stats.total_invoices_count : 0}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {stats?.general_tax_count ?? 0} General • {stats?.payment_terms_tax_count ?? 0} Payment Terms
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tax Breakdown Pills by Type */}
      {stats && stats.tax_type_breakdown && Object.keys(stats.tax_type_breakdown).length > 0 && (
        <div className="flex flex-wrap items-center gap-2 p-3 bg-muted/30 border border-border/50 rounded-xl">
          <span className="text-xs font-medium text-muted-foreground mr-1 flex items-center gap-1.5">
            <Receipt className="h-3.5 w-3.5" />
            Tax Class Breakdown:
          </span>
          {Object.entries(stats.tax_type_breakdown).map(([type, count]) => (
            <Badge
              key={type}
              variant="outline"
              className={`cursor-pointer transition-colors ${
                taxTypeFilter.toUpperCase() === type.toUpperCase()
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-background hover:bg-muted'
              }`}
              onClick={() => {
                setTaxTypeFilter(taxTypeFilter.toUpperCase() === type.toUpperCase() ? 'all' : type)
              }}
            >
              {type}: {count} {count === 1 ? 'invoice' : 'invoices'}
            </Badge>
          ))}
          {taxTypeFilter !== 'all' && (
            <Button
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-xs text-muted-foreground hover:text-foreground"
              onClick={() => setTaxTypeFilter('all')}
            >
              Reset tax filter
            </Button>
          )}
        </div>
      )}

      {/* Main Table Card */}
      <Card className="shadow-xs">
        <CardHeader className="p-4 sm:p-6 border-b border-border/40">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <CardTitle className="text-lg font-semibold text-foreground flex items-center gap-2">
                Invoices Tax Register
                <Badge variant="secondary" className="font-mono text-xs">
                  {totalInvoicesCount} Total
                </Badge>
              </CardTitle>
              <CardDescription className="text-xs sm:text-sm mt-0.5">
                Breakdown of net subtotals, tax rates, calculated taxes, and AI reconciliation amounts.
              </CardDescription>
            </div>

            {/* Filter controls */}
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Search input */}
              <div className="relative min-w-[200px] sm:min-w-[240px]">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search invoice or vendor..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 text-xs sm:text-sm h-9"
                />
              </div>

              {/* Status Filter */}
              <select
                value={taxFilter}
                onChange={(e) => setTaxFilter(e.target.value as any)}
                aria-label="Filter by tax application status"
                className="h-9 px-3 rounded-md border border-input bg-background text-xs sm:text-sm font-medium shadow-xs focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="all">All Statuses</option>
                <option value="tax_only">Tax Applied Only</option>
                <option value="standard_only">Standard (No Tax)</option>
              </select>

              {/* Invoice Type Filter */}
              <select
                value={invoiceTypeFilter}
                onChange={(e) => setInvoiceTypeFilter(e.target.value as any)}
                aria-label="Filter by invoice contract terms"
                className="h-9 px-3 rounded-md border border-input bg-background text-xs sm:text-sm font-medium shadow-xs focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="all">All Invoice Types</option>
                <option value="general">General Invoices</option>
                <option value="payment_terms">Payment Terms Invoices</option>
              </select>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {loading ? (
            <div className="flex flex-col items-center justify-center p-16 space-y-3">
              <RefreshCw className="h-8 w-8 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">Loading invoice tax details...</p>
            </div>
          ) : filteredInvoices.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-16 text-center space-y-3">
              <div className="p-3 rounded-full bg-muted text-muted-foreground">
                <Filter className="h-6 w-6" />
              </div>
              <h3 className="font-semibold text-foreground">No invoices match the filter</h3>
              <p className="text-xs sm:text-sm text-muted-foreground max-w-sm">
                Try clearing your search query or selecting a different tax status filter.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchQuery('')
                  setTaxFilter('all')
                  setTaxTypeFilter('all')
                  setInvoiceTypeFilter('all')
                }}
              >
                Reset all filters
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-[120px]">Invoice #</TableHead>
                    <TableHead>Vendor</TableHead>
                    <TableHead>Contract Type</TableHead>
                    <TableHead>Due Date</TableHead>
                    <TableHead className="text-right">Net Subtotal</TableHead>
                    <TableHead className="text-center">Tax Rate</TableHead>
                    <TableHead className="text-right">Tax Amount</TableHead>
                    <TableHead className="text-right">Gross Total</TableHead>
                    <TableHead className="text-right">Recon Target</TableHead>
                    <TableHead className="text-center">Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleInvoices.map((inv) => (
                    <TableRow key={inv.invoice_id} className="hover:bg-muted/40 transition-colors">
                      {/* Invoice Number */}
                      <TableCell className="font-mono font-medium text-xs sm:text-sm">
                        {inv.invoice_number || `INV-${inv.invoice_id}`}
                      </TableCell>

                      {/* Vendor Name */}
                      <TableCell className="font-medium text-xs sm:text-sm max-w-[180px] truncate">
                        {inv.vendor_name}
                      </TableCell>

                      {/* Contract Type (General vs Payment Term) */}
                      <TableCell>
                        {inv.ai_reconciliation_scheduled ? (
                          <Badge variant="outline" className="border-blue-500/30 text-blue-600 dark:text-blue-400 bg-blue-500/10 text-[11px] gap-1">
                            <Clock className="h-3 w-3" />
                            Net {inv.payment_terms_days ?? 30}
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="border-gray-500/20 text-muted-foreground text-[11px]">
                            General
                          </Badge>
                        )}
                      </TableCell>

                      {/* Due Date */}
                      <TableCell className="text-xs text-muted-foreground">
                        {inv.due_date ? inv.due_date.slice(0, 10) : '—'}
                      </TableCell>

                      {/* Net Subtotal */}
                      <TableCell className="text-right font-medium text-xs sm:text-sm">
                        {inv.tax_applied ? (
                          <span className="text-indigo-600 dark:text-indigo-400 font-semibold">
                            {formatCurrency(inv.subtotal)}
                          </span>
                        ) : (
                          formatCurrency(inv.total)
                        )}
                      </TableCell>

                      {/* Tax Rate */}
                      <TableCell className="text-center text-xs">
                        {inv.tax_applied ? (
                          <Badge variant="secondary" className="font-mono text-[11px]">
                            {inv.tax_rate}% {inv.tax_type}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground text-xs">—</span>
                        )}
                      </TableCell>

                      {/* Tax Amount */}
                      <TableCell className="text-right font-medium text-xs sm:text-sm">
                        {inv.tax_applied ? (
                          <span className="text-emerald-600 dark:text-emerald-400">
                            +{formatCurrency(inv.tax_amount)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground text-xs">$0.00</span>
                        )}
                      </TableCell>

                      {/* Gross Total */}
                      <TableCell className="text-right font-semibold text-xs sm:text-sm">
                        {formatCurrency(inv.total)}
                      </TableCell>

                      {/* AI Reconciliation Target */}
                      <TableCell className="text-right font-mono text-xs sm:text-sm">
                        <div className="flex items-center justify-end gap-1">
                          <span className={inv.tax_applied ? 'font-bold text-indigo-600 dark:text-indigo-400' : 'text-foreground'}>
                            {formatCurrency(inv.reconciliation_amount)}
                          </span>
                          {inv.tax_applied && (
                            <Badge variant="outline" className="text-[9px] py-0 px-1 border-indigo-500/40 text-indigo-600 dark:text-indigo-400 bg-indigo-500/10">
                              Subtotal
                            </Badge>
                          )}
                        </div>
                      </TableCell>

                      {/* Tax Status Badge */}
                      <TableCell className="text-center">
                        {inv.tax_applied ? (
                          <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-[11px] font-medium">
                            <CheckCircle2 className="h-3 w-3 mr-1" />
                            {inv.tax_type} Applied
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-[11px] text-muted-foreground">
                            Standard
                          </Badge>
                        )}
                      </TableCell>

                      {/* Actions */}
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 px-2 text-xs"
                            onClick={() => openApplyTaxModal(inv)}
                            title={inv.tax_applied ? 'Edit Tax Details' : 'Apply Tax to Invoice'}
                          >
                            <Edit className="h-3.5 w-3.5 mr-1" />
                            {inv.tax_applied ? 'Edit' : 'Apply'}
                          </Button>
                          {inv.tax_applied && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 px-2 text-xs text-rose-500 hover:text-rose-600 hover:bg-rose-500/10"
                              onClick={() => handleRemoveTax(inv)}
                              title="Remove Tax"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {/* Lazy Loading Sentinel Bar */}
              <div
                ref={invoicesSentinelRef}
                className="p-3 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-muted-foreground bg-muted/20"
              >
                <div className="flex items-center gap-2">
                  {loadingMoreInvoices && <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />}
                  <span>
                    Showing {visibleInvoicesCount} of {totalInvoicesCount}{' '}
                    {totalInvoicesCount === 1 ? 'invoice' : 'invoices'}
                  </span>
                </div>
                {hasMoreInvoices ? (
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-muted-foreground hidden md:inline">
                      Auto-loading on scroll
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={loadingMoreInvoices}
                      onClick={loadMoreInvoices}
                      className="h-7 text-xs px-2.5"
                    >
                      {loadingMoreInvoices ? (
                        <>
                          <Loader2 className="h-3 w-3 animate-spin mr-1" />
                          Loading...
                        </>
                      ) : (
                        'Load More (+10)'
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={loadAllInvoices}
                      className="h-7 text-xs px-2.5 text-primary hover:text-primary hover:bg-primary/10"
                    >
                      Show All ({totalInvoicesCount})
                    </Button>
                  </div>
                ) : totalInvoicesCount > 0 ? (
                  <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    All invoices loaded
                  </span>
                ) : null}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Apply / Edit Tax Modal Dialog */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Receipt className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              Configure Invoice Tax
            </DialogTitle>
            <DialogDescription>
              Specify subtotal, tax rate, and tax type. Pre-reconciliation will match against the subtotal.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Invoice Info */}
            <div className="p-3 rounded-lg bg-muted/50 border border-border/50 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Invoice #:</span>
                <span className="font-mono font-medium text-foreground">{modalInvoiceNumber || '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Vendor:</span>
                <span className="font-medium text-foreground">{modalVendor || '—'}</span>
              </div>
            </div>

            {/* Tax Type */}
            <div className="space-y-1.5">
              <label htmlFor="tax-type-select" className="text-xs font-medium text-foreground">
                Tax Category / Type
              </label>
              <select
                id="tax-type-select"
                value={modalTaxType}
                onChange={(e) => setModalTaxType(e.target.value)}
                className="w-full h-9 px-3 rounded-md border border-input bg-background text-sm font-medium shadow-xs focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="GST">GST (Goods and Services Tax)</option>
                <option value="VAT">VAT (Value Added Tax)</option>
                <option value="Sales Tax">Sales Tax</option>
                <option value="Custom">Custom / Other Tax</option>
              </select>
            </div>

            {/* Net Subtotal */}
            <div className="space-y-1.5">
              <label htmlFor="net-subtotal-input" className="text-xs font-medium text-foreground flex items-center justify-between">
                <span>Net Subtotal Amount ($)</span>
                <span className="text-[11px] text-indigo-600 dark:text-indigo-400 font-normal">
                  Reconciliation Match Target
                </span>
              </label>
              <div className="relative">
                <DollarSign className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="net-subtotal-input"
                  type="number"
                  step="0.01"
                  min="0"
                  value={modalSubtotal}
                  onChange={(e) => handleSubtotalChange(e.target.value)}
                  className="pl-8 text-sm font-mono"
                  placeholder="e.g. 10000"
                />
              </div>
            </div>

            {/* Tax Rate & Tax Amount Grid */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="tax-rate-input" className="text-xs font-medium text-foreground">Tax Rate (%)</label>
                <div className="relative">
                  <Percent className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="tax-rate-input"
                    type="number"
                    step="0.1"
                    min="0"
                    value={modalTaxRate}
                    onChange={(e) => handleTaxRateChange(e.target.value)}
                    className="pl-8 text-sm font-mono"
                    placeholder="18"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="tax-amount-input" className="text-xs font-medium text-foreground">Tax Amount ($)</label>
                <div className="relative">
                  <DollarSign className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="tax-amount-input"
                    type="number"
                    step="0.01"
                    min="0"
                    value={modalTaxAmount}
                    onChange={(e) => handleTaxAmountChange(e.target.value)}
                    className="pl-8 text-sm font-mono"
                    placeholder="1800"
                  />
                </div>
              </div>
            </div>

            {/* Total Gross Amount */}
            <div className="space-y-1.5">
              <label htmlFor="gross-total-input" className="text-xs font-medium text-foreground">
                Gross Total Invoice Amount ($)
              </label>
              <div className="relative">
                <DollarSign className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="gross-total-input"
                  type="number"
                  step="0.01"
                  value={modalTotal}
                  readOnly
                  className="pl-8 text-sm font-mono bg-muted/40 font-semibold"
                />
              </div>
              <p className="text-[11px] text-muted-foreground">
                Computed as Net Subtotal + Tax Amount.
              </p>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setIsModalOpen(false)}
              disabled={submittingTax}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSaveTax}
              disabled={submittingTax}
              className="gap-2 bg-indigo-600 hover:bg-indigo-700 text-white"
            >
              {submittingTax ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                'Save Tax Details'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
