import React, { useState, useEffect, useCallback, useRef } from 'react'
import {
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  FileCheck2,
  UploadCloud,
  Download,
  Database,
  Search,
  Eye,
  CheckCircle2,
  XCircle,
  Lock,
  Building,
  Landmark,
  Mail,
  TrendingUp,
  FileText,
  Sparkles,
  Loader2,
  Plus,
} from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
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
import {
  uploadAndCheckFraudDocument,
  checkInvoicesForFraud,
  scanDbInvoicesForFraud,
  fetchFraudRecords,
  resolveFraudRecord,
  exportCleanInvoicesCSV,
  importCleanInvoices,
  fetchVendors,
  createOrUpdateVendor,
} from '../services/fraudApi'
import type {
  FraudCheckBatchResponse,
  FraudEvaluatedInvoice,
  FraudDetectionSummary,
  Vendor,
  VendorCreate,
} from '../types'

// ---------------------------------------------------------------------------
// Demo Attack Vectors for Fast Testing
// ---------------------------------------------------------------------------
const DEMO_TEST_SCENARIOS = [
  {
    vendor_name: 'Cloudflare, Inc.',
    amount: 3200.0,
    invoice_number: 'INV-CF-SCAM-01',
    due_date: '2026-10-15',
    invoice_date: '2026-09-24',
    sender_email: 'billing@cloudflare.com',
    bank_name: 'Wells Fargo Bank (Attacker Account)',
    bank_account_number: '9998887776', // Mismatch vs registered 1234567890
    bank_routing_number: '121000358',
    tax_id: '27-0402128',
    physical_address: '101 Townsend St, San Francisco, CA 94107',
    description: 'Attack Vector 1: Vendor Impersonation (Bank Account Hijack)',
  },
  {
    vendor_name: 'Cloudflare, Inc.',
    amount: 2850.0,
    invoice_number: 'INV-CF-SPOOF-02',
    due_date: '2026-10-18',
    invoice_date: '2026-09-24',
    sender_email: 'billing@cloudfIare-support.com', // Typosquatting homoglyph 'I' + '-support'
    bank_name: 'Silicon Valley Bank / First Citizens',
    bank_account_number: '1234567890',
    bank_routing_number: '121000358',
    tax_id: '27-0402128',
    physical_address: '101 Townsend St, San Francisco, CA 94107',
    description: 'Attack Vector 2: Domain & Email Spoofing (Lookalike Domain)',
  },
  {
    vendor_name: 'Apex Shell Logistics LLC',
    amount: 495.0, // Sub-$500 auto-approval circumvention
    invoice_number: 'INV-SHELL-495',
    due_date: '2026-09-30',
    invoice_date: '2026-09-24',
    sender_email: 'invoicing@apex-supplies-pmb.com',
    bank_name: 'Metropolitan Commercial Bank',
    bank_account_number: '4488220011',
    bank_routing_number: '026009593',
    tax_id: 'PENDING', // Missing/invalid Tax ID
    physical_address: 'P.O. Box 884 Suite PMB, Dover, DE 19901', // PO Box
    description: 'Attack Vector 3: Ghost Vendor (Fake Shell Company)',
  },
  {
    vendor_name: 'Amazon Web Services, Inc.',
    amount: 38500.0, // Historical average is $4,850 (+690% spike)
    invoice_number: 'INV-AWS-SPIKE-04',
    due_date: '2026-10-05',
    invoice_date: '2026-09-24',
    sender_email: 'no-reply-aws@amazon.com',
    bank_name: 'JPMorgan Chase Bank, N.A.',
    bank_account_number: '4490182736',
    bank_routing_number: '021000021',
    tax_id: '47-0849298',
    physical_address: '410 Terry Avenue North, Seattle, WA 98109',
    description: 'Attack Vector 4: Historical Spike & Velocity Anomaly',
  },
  {
    vendor_name: 'Cloudflare, Inc.',
    amount: 3200.0,
    invoice_number: 'INV-CF-CLEAN-05',
    due_date: '2026-10-15',
    invoice_date: '2026-09-24',
    sender_email: 'billing@cloudflare.com',
    bank_name: 'Silicon Valley Bank / First Citizens',
    bank_account_number: '1234567890', // Exact match
    bank_routing_number: '121000358',
    tax_id: '27-0402128', // Valid EIN
    physical_address: '101 Townsend St, San Francisco, CA 94107',
    description: 'Legitimate Correct Invoice: Verified Clean & Safe',
  },
]

export function FraudDetectionPage() {
  const [invoices, setInvoices] = useState<FraudEvaluatedInvoice[]>([])
  const [vendors, setVendors] = useState<Vendor[]>([])
  const [summary, setSummary] = useState<FraudDetectionSummary>({
    total_scanned: 0,
    clean_count: 0,
    quarantined_count: 0,
    flagged_count: 0,
    bank_impersonation_count: 0,
    domain_spoofing_count: 0,
    ghost_vendor_count: 0,
    volume_anomaly_count: 0,
    clean_amount: 0,
    quarantined_amount: 0,
  })

  const [activeTab, setActiveTab] = useState<'all' | 'clean' | 'quarantined' | 'flagged' | 'vendors'>('all')
  const [searchTerm, setSearchTerm] = useState('')
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [exportingCsv, setExportingCsv] = useState(false)
  const [importingClean, setImportingClean] = useState(false)
  const [scanningDb, setScanningDb] = useState(false)

  // Modals
  const [selectedAuditInvoice, setSelectedAuditInvoice] = useState<FraudEvaluatedInvoice | null>(null)
  const [newVendorModalOpen, setNewVendorModalOpen] = useState(false)
  const [newVendorForm, setNewVendorForm] = useState<VendorCreate>({
    name: '',
    official_domain: '',
    official_email: '',
    bank_name: '',
    bank_account_number: '',
    bank_routing_number: '',
    tax_id: '',
    physical_address: '',
    is_po_box: false,
    historical_avg_amount: 0,
  })

  const fileInputRef = useRef<HTMLInputElement>(null)

  // ---------------------------------------------------------------------------
  // 1. Initial Load & Data Fetching
  // ---------------------------------------------------------------------------
  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [recordsData, vendorsData] = await Promise.all([
        fetchFraudRecords(),
        fetchVendors(),
      ])
      setInvoices(recordsData)
      setVendors(vendorsData)

      // Recompute summary
      let cleanCount = 0
      let quarCount = 0
      let flagCount = 0
      let bankImpCount = 0
      let domainSpoofCount = 0
      let ghostCount = 0
      let volAnomalyCount = 0
      let cleanAmt = 0
      let quarAmt = 0

      for (const inv of recordsData) {
        if (inv.is_clean) {
          cleanCount++
          cleanAmt += inv.amount
        } else if (inv.status === 'quarantined') {
          quarCount++
          quarAmt += inv.amount
        } else {
          flagCount++
        }

        for (const sig of inv.signals || []) {
          if (sig.signal_type === 'bank_account_hijack') bankImpCount++
          if (sig.signal_type === 'domain_email_spoofing') domainSpoofCount++
          if (sig.signal_type === 'ghost_vendor_shell') ghostCount++
          if (sig.signal_type === 'volume_anomaly') volAnomalyCount++
        }
      }

      setSummary({
        total_scanned: recordsData.length,
        clean_count: cleanCount,
        quarantined_count: quarCount,
        flagged_count: flagCount,
        bank_impersonation_count: bankImpCount,
        domain_spoofing_count: domainSpoofCount,
        ghost_vendor_count: ghostCount,
        volume_anomaly_count: volAnomalyCount,
        clean_amount: cleanAmt,
        quarantined_amount: quarAmt,
      })
    } catch (err: any) {
      toast.error('Failed to load fraud detection audit logs.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  // ---------------------------------------------------------------------------
  // 2. Document Upload & Evaluation
  // ---------------------------------------------------------------------------
  const handleFileUpload = async (file: File) => {
    const validExts = ['.pdf', '.png', '.jpg', '.jpeg', '.csv']
    const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase()
    if (!validExts.includes(ext)) {
      toast.error(`Unsupported file type "${ext}". Please upload PDF, PNG, JPG, or CSV invoice file.`)
      return
    }

    setUploading(true)
    try {
      const res: FraudCheckBatchResponse = await uploadAndCheckFraudDocument(file)
      toast.success(res.message)
      await loadData()
    } catch (err: any) {
      toast.error(err.message || 'Fraud analysis failed on uploaded document.')
    } finally {
      setUploading(false)
    }
  }

  // ---------------------------------------------------------------------------
  // 3. Demo Attack Vectors Simulator
  // ---------------------------------------------------------------------------
  const handleRunDemoScenarios = async () => {
    setLoading(true)
    try {
      const res: FraudCheckBatchResponse = await checkInvoicesForFraud(DEMO_TEST_SCENARIOS)
      toast.success(`Demo Attack Vectors evaluated: ${res.message}`)
      await loadData()
    } catch (err: any) {
      toast.error(err.message || 'Failed running demo attack vectors.')
    } finally {
      setLoading(false)
    }
  }

  // ---------------------------------------------------------------------------
  // 4. Scan Existing DB Invoices
  // ---------------------------------------------------------------------------
  const handleScanDbInvoices = async () => {
    setScanningDb(true)
    try {
      const res: FraudCheckBatchResponse = await scanDbInvoicesForFraud()
      toast.success(res.message)
      await loadData()
    } catch (err: any) {
      toast.error(err.message || 'Failed to scan database invoices.')
    } finally {
      setScanningDb(false)
    }
  }

  // ---------------------------------------------------------------------------
  // 5. Download Clean CSV (Only Correct Invoices)
  // ---------------------------------------------------------------------------
  const handleDownloadCleanCSV = async () => {
    setExportingCsv(true)
    try {
      const { blob, filename } = await exportCleanInvoicesCSV()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)

      toast.success('Clean Invoices CSV downloaded! Contains only verified non-fraudulent invoices.')
    } catch (err: any) {
      toast.error(err.message || 'Failed to download clean invoices CSV.')
    } finally {
      setExportingCsv(false)
    }
  }

  // ---------------------------------------------------------------------------
  // 6. 1-Click Import Clean to Invoices Table
  // ---------------------------------------------------------------------------
  const handleImportCleanInvoices = async () => {
    setImportingClean(true)
    try {
      const res = await importCleanInvoices()
      toast.success(res.message)
    } catch (err: any) {
      toast.error(err.message || 'Failed to import clean invoices.')
    } finally {
      setImportingClean(false)
    }
  }

  // ---------------------------------------------------------------------------
  // 7. Resolve Record (Quarantine or Approve Clean)
  // ---------------------------------------------------------------------------
  const handleResolve = async (id: number, action: 'quarantine' | 'approve_clean') => {
    try {
      const res = await resolveFraudRecord(id, action)
      toast.success(res.message)
      await loadData()
      if (selectedAuditInvoice && selectedAuditInvoice.id === id) {
        setSelectedAuditInvoice(res.record)
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to resolve record.')
    }
  }

  // ---------------------------------------------------------------------------
  // 8. Register Trusted Vendor
  // ---------------------------------------------------------------------------
  const handleSaveVendor = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newVendorForm.name.trim()) {
      toast.error('Vendor name is required.')
      return
    }

    try {
      await createOrUpdateVendor(newVendorForm)
      toast.success(`Trusted vendor "${newVendorForm.name}" registered successfully.`)
      setNewVendorModalOpen(false)
      setNewVendorForm({
        name: '',
        official_domain: '',
        official_email: '',
        bank_name: '',
        bank_account_number: '',
        bank_routing_number: '',
        tax_id: '',
        physical_address: '',
        is_po_box: false,
        historical_avg_amount: 0,
      })
      await loadData()
    } catch (err: any) {
      toast.error(err.message || 'Failed to register vendor.')
    }
  }

  // Currency Formatter
  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val)

  // Filtered Invoices
  const filteredInvoices = invoices.filter((inv) => {
    // Tab filter
    if (activeTab === 'clean' && !inv.is_clean) return false
    if (activeTab === 'quarantined' && inv.status !== 'quarantined') return false
    if (activeTab === 'flagged' && (inv.is_clean || inv.status === 'quarantined')) return false

    // Search filter
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase()
      const matchVendor = inv.vendor_name.toLowerCase().includes(q)
      const matchInvNum = (inv.invoice_number || '').toLowerCase().includes(q)
      const matchEmail = (inv.sender_email || '').toLowerCase().includes(q)
      const matchReason = (inv.reason || '').toLowerCase().includes(q)
      if (!matchVendor && !matchInvNum && !matchEmail && !matchReason) return false
    }

    return true
  })

  // Status Badge Component
  const renderStatusBadge = (inv: FraudEvaluatedInvoice) => {
    if (inv.status === 'quarantined') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-100 dark:bg-rose-950/80 text-rose-800 dark:text-rose-200 border border-rose-300 dark:border-rose-800">
          <span className="w-1.5 h-1.5 rounded-full bg-rose-600 animate-pulse" />
          🚨 Quarantined (Payment Blocked)
        </span>
      )
    }
    if (inv.status === 'flagged_spoofed_sender') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-800">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-600" />
          🟠 Spoofed Sender
        </span>
      )
    }
    if (inv.status === 'flagged_ghost_vendor') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-yellow-100 dark:bg-yellow-950/80 text-yellow-800 dark:text-yellow-200 border border-yellow-300 dark:border-yellow-800">
          <span className="w-1.5 h-1.5 rounded-full bg-yellow-600" />
          🟡 Ghost Vendor / Shell
        </span>
      )
    }
    if (inv.status === 'flagged_anomaly') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-purple-100 dark:bg-purple-950/80 text-purple-800 dark:text-purple-200 border border-purple-300 dark:border-purple-800">
          <span className="w-1.5 h-1.5 rounded-full bg-purple-600" />
          🟣 Volume Anomaly
        </span>
      )
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-800">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
        🟢 Verified Clean
      </span>
    )
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header Banner */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-border/60 pb-5">
        <div>
          <div className="flex items-center gap-2.5 mb-1.5">
            <div className="p-2 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white shadow-md shadow-indigo-500/20">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              AI Fraud Shield & Anti-Impersonation
            </h1>
            <Badge variant="outline" className="text-xs bg-indigo-50/60 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800">
              Autonomous Defense
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground max-w-3xl">
            Real-time B2B payment protection: detects <span className="font-semibold text-foreground">Vendor Impersonation (Bank Hijacking)</span>, <span className="font-semibold text-foreground">Domain & Email Spoofing</span>, <span className="font-semibold text-foreground">Ghost Vendors (Shell Companies)</span>, and <span className="font-semibold text-foreground">Volume Anomalies</span>. Isolates threats and exports only verified correct invoices.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="default"
            size="sm"
            onClick={handleDownloadCleanCSV}
            disabled={exportingCsv || summary.clean_count === 0}
            className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm gap-2"
          >
            {exportingCsv ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            Download Clean CSV ({summary.clean_count})
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleImportCleanInvoices}
            disabled={importingClean || summary.clean_count === 0}
            className="gap-2 border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
          >
            {importingClean ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileCheck2 className="h-4 w-4" />}
            1-Click Import Clean
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleScanDbInvoices}
            disabled={scanningDb}
            className="gap-2"
          >
            {scanningDb ? <Loader2 className="h-4 w-4 animate-spin" /> : <Database className="h-4 w-4" />}
            Scan DB Invoices
          </Button>

          <Button
            variant="secondary"
            size="sm"
            onClick={handleRunDemoScenarios}
            disabled={loading}
            className="gap-2 bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 hover:bg-purple-100"
          >
            <Sparkles className="h-4 w-4" />
            Load Demo Vectors
          </Button>
        </div>
      </div>

      {/* KPI Overview Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* Total Scanned */}
        <Card className="border border-border/70 shadow-sm bg-card">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-muted-foreground mb-1">
              <span className="text-xs font-medium uppercase tracking-wider">Total Scanned</span>
              <FileText className="h-4 w-4 text-blue-500" />
            </div>
            <div className="text-2xl font-bold tracking-tight text-foreground">{summary.total_scanned}</div>
            <p className="text-[11px] text-muted-foreground mt-1">Invoices passed through AI Shield</p>
          </CardContent>
        </Card>

        {/* Verified Clean */}
        <Card className="border border-emerald-500/30 shadow-sm bg-emerald-50/20 dark:bg-emerald-950/10">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400 mb-1">
              <span className="text-xs font-medium uppercase tracking-wider">Verified Clean</span>
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div className="text-2xl font-bold tracking-tight text-emerald-700 dark:text-emerald-300">
              {summary.clean_count}
            </div>
            <p className="text-[11px] text-emerald-600/80 dark:text-emerald-400/80 mt-1 font-medium">
              {formatCurrency(summary.clean_amount)} safe for payment
            </p>
          </CardContent>
        </Card>

        {/* Quarantined */}
        <Card className="border border-rose-500/30 shadow-sm bg-rose-50/20 dark:bg-rose-950/10">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-rose-700 dark:text-rose-400 mb-1">
              <span className="text-xs font-medium uppercase tracking-wider">Quarantined</span>
              <Lock className="h-4 w-4" />
            </div>
            <div className="text-2xl font-bold tracking-tight text-rose-700 dark:text-rose-300">
              {summary.quarantined_count}
            </div>
            <p className="text-[11px] text-rose-600/80 dark:text-rose-400/80 mt-1 font-medium">
              {formatCurrency(summary.quarantined_amount)} money movement blocked
            </p>
          </CardContent>
        </Card>

        {/* CFO Review Required */}
        <Card className="border border-amber-500/30 shadow-sm bg-amber-50/20 dark:bg-amber-950/10">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-amber-700 dark:text-amber-400 mb-1">
              <span className="text-xs font-medium uppercase tracking-wider">CFO Review</span>
              <AlertTriangle className="h-4 w-4" />
            </div>
            <div className="text-2xl font-bold tracking-tight text-amber-700 dark:text-amber-300">
              {summary.flagged_count}
            </div>
            <p className="text-[11px] text-amber-600/80 dark:text-amber-400/80 mt-1 font-medium">
              Ghost vendors & volume anomalies
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 4 Threat Detection Pillars */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-lg border border-border/70 bg-card flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground font-medium">1. Bank Account Hijack</p>
            <p className="text-lg font-bold text-foreground mt-0.5">{summary.bank_impersonation_count}</p>
          </div>
          <Landmark className="h-6 w-6 text-rose-500/70" />
        </div>

        <div className="p-3.5 rounded-lg border border-border/70 bg-card flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground font-medium">2. Domain / Spoofing</p>
            <p className="text-lg font-bold text-foreground mt-0.5">{summary.domain_spoofing_count}</p>
          </div>
          <Mail className="h-6 w-6 text-amber-500/70" />
        </div>

        <div className="p-3.5 rounded-lg border border-border/70 bg-card flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground font-medium">3. Ghost Shell Vendors</p>
            <p className="text-lg font-bold text-foreground mt-0.5">{summary.ghost_vendor_count}</p>
          </div>
          <Building className="h-6 w-6 text-yellow-500/70" />
        </div>

        <div className="p-3.5 rounded-lg border border-border/70 bg-card flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground font-medium">4. Historical Spikes</p>
            <p className="text-lg font-bold text-foreground mt-0.5">{summary.volume_anomaly_count}</p>
          </div>
          <TrendingUp className="h-6 w-6 text-purple-500/70" />
        </div>
      </div>

      {/* File Upload Zone */}
      <Card className="border-dashed border-2 border-border/90 hover:border-indigo-500/60 transition-all bg-card/60">
        <CardContent className="p-6">
          <div
            className="flex flex-col items-center justify-center text-center cursor-pointer py-4"
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              type="file"
              ref={fileInputRef}
              className="hidden"
              accept=".pdf,.png,.jpg,.jpeg,.csv"
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  handleFileUpload(e.target.files[0])
                }
              }}
            />
            <div className="p-3 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 mb-3 shadow-inner">
              {uploading ? (
                <Loader2 className="h-7 w-7 animate-spin" />
              ) : (
                <UploadCloud className="h-7 w-7" />
              )}
            </div>
            <h3 className="text-base font-semibold text-foreground">
              {uploading ? 'Extracting & Running 4-Tier Fraud Checks...' : 'Drop Invoice Document or CSV for Fraud Audit'}
            </h3>
            <p className="text-xs text-muted-foreground max-w-md mt-1">
              Supports PDF, PNG, JPG, or CSV batches up to 15MB. Qwen Vision extracts bank details, sender email, Tax ID, and addresses automatically.
            </p>
            <div className="flex items-center gap-2 mt-3">
              <Badge variant="outline" className="text-[10px] uppercase font-mono">PDF</Badge>
              <Badge variant="outline" className="text-[10px] uppercase font-mono">CSV</Badge>
              <Badge variant="outline" className="text-[10px] uppercase font-mono">PNG / JPG</Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Filter Tabs & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2">
        <div className="flex items-center gap-1.5 p-1 rounded-lg bg-muted/60 border border-border/70 overflow-x-auto">
          <button
            onClick={() => setActiveTab('all')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
              activeTab === 'all'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            All Invoices ({invoices.length})
          </button>
          <button
            onClick={() => setActiveTab('clean')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all flex items-center gap-1.5 ${
              activeTab === 'clean'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Verified Clean ({summary.clean_count})
          </button>
          <button
            onClick={() => setActiveTab('quarantined')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all flex items-center gap-1.5 ${
              activeTab === 'quarantined'
                ? 'bg-rose-600 text-white shadow-sm'
                : 'text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30'
            }`}
          >
            <Lock className="h-3.5 w-3.5" />
            Quarantined ({summary.quarantined_count})
          </button>
          <button
            onClick={() => setActiveTab('flagged')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all flex items-center gap-1.5 ${
              activeTab === 'flagged'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            CFO Review ({summary.flagged_count})
          </button>
          <button
            onClick={() => setActiveTab('vendors')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all flex items-center gap-1.5 ${
              activeTab === 'vendors'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Building className="h-3.5 w-3.5" />
            Trusted Vendors ({vendors.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'vendors' && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setNewVendorModalOpen(true)}
              className="gap-1.5 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              Register Vendor
            </Button>
          )}
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Search vendor, invoice, email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-8 h-9 text-xs"
            />
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      {activeTab === 'vendors' ? (
        /* Trusted Vendor Registry View */
        <Card className="border border-border/70 shadow-sm overflow-hidden">
          <CardHeader className="bg-muted/30 border-b border-border/50 py-3.5 px-4">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-sm font-semibold">Trusted Vendor Verification Directory</CardTitle>
                <CardDescription className="text-xs">
                  Ground-truth registry used by FastAPI backend to verify bank accounts, routing numbers, and official domains.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted/40 border-b border-border/60 text-muted-foreground uppercase tracking-wider font-semibold">
                  <tr>
                    <th className="py-2.5 px-4">Vendor Name</th>
                    <th className="py-2.5 px-4">Official Domain</th>
                    <th className="py-2.5 px-4">Verified Bank Account</th>
                    <th className="py-2.5 px-4">Routing / IFSC</th>
                    <th className="py-2.5 px-4">Tax ID (EIN/GST)</th>
                    <th className="py-2.5 px-4">Physical Address</th>
                    <th className="py-2.5 px-4 text-right">6M Avg Ticket</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40">
                  {vendors.map((v) => (
                    <tr key={v.id} className="hover:bg-muted/20 transition-colors">
                      <td className="py-3 px-4 font-semibold text-foreground">
                        <div className="flex items-center gap-1.5">
                          <span>{v.name}</span>
                          {v.is_trusted && (
                            <Badge variant="outline" className="text-[10px] py-0 px-1 border-emerald-500/40 text-emerald-600 bg-emerald-50/50">
                              Verified
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-muted-foreground">{v.official_domain || '—'}</td>
                      <td className="py-3 px-4 font-mono font-medium text-foreground">
                        {v.bank_account_number ? `****${v.bank_account_number.slice(-4)} (${v.bank_account_number})` : '—'}
                      </td>
                      <td className="py-3 px-4 font-mono text-muted-foreground">{v.bank_routing_number || '—'}</td>
                      <td className="py-3 px-4 font-mono text-muted-foreground">{v.tax_id || '—'}</td>
                      <td className="py-3 px-4 text-muted-foreground max-w-xs truncate">{v.physical_address || '—'}</td>
                      <td className="py-3 px-4 text-right font-medium text-foreground">{formatCurrency(v.historical_avg_amount)}</td>
                    </tr>
                  ))}
                  {vendors.length === 0 && (
                    <tr>
                      <td colSpan={7} className="text-center py-8 text-muted-foreground">
                        No registered vendors yet. Auto-seeding default enterprise vendors...
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      ) : (
        /* Invoices Evaluation Table */
        <Card className="border border-border/70 shadow-sm overflow-hidden">
          <CardHeader className="bg-muted/30 border-b border-border/50 py-3.5 px-4 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm font-semibold">
                {activeTab === 'clean'
                  ? '🛡️ Verified Correct Invoices (Ready for Payment & CSV Download)'
                  : activeTab === 'quarantined'
                  ? '🚨 Quarantined High-Risk Threats'
                  : activeTab === 'flagged'
                  ? '⚠️ Invoices Requiring CFO Manual Review'
                  : 'All Evaluated Invoices'}
              </CardTitle>
              <CardDescription className="text-xs">
                Click any invoice row to view forensic audit signals and extracted evidence.
              </CardDescription>
            </div>
            <div className="text-xs text-muted-foreground">
              Showing <span className="font-semibold text-foreground">{filteredInvoices.length}</span> of {invoices.length} record(s)
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted/40 border-b border-border/60 text-muted-foreground uppercase tracking-wider font-semibold">
                  <tr>
                    <th className="py-2.5 px-4">Invoice / Date</th>
                    <th className="py-2.5 px-4">Vendor</th>
                    <th className="py-2.5 px-4 text-right">Amount</th>
                    <th className="py-2.5 px-4">Fraud Status</th>
                    <th className="py-2.5 px-4">Bank Verification</th>
                    <th className="py-2.5 px-4">Domain / Sender</th>
                    <th className="py-2.5 px-4">Tax ID & Address</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40">
                  {filteredInvoices.map((inv, idx) => (
                    <tr
                      key={inv.id || idx}
                      className="hover:bg-muted/20 transition-colors cursor-pointer"
                      onClick={() => setSelectedAuditInvoice(inv)}
                    >
                      {/* Invoice & Date */}
                      <td className="py-3 px-4">
                        <div className="font-medium text-foreground">{inv.invoice_number || `INV-${inv.id || idx + 1}`}</div>
                        <div className="text-[11px] text-muted-foreground">{inv.due_date || inv.invoice_date || 'N/A'}</div>
                      </td>

                      {/* Vendor */}
                      <td className="py-3 px-4">
                        <div className="font-semibold text-foreground">{inv.vendor_name}</div>
                        {inv.registered_domain && (
                          <div className="text-[10px] text-muted-foreground font-mono">Ref: {inv.registered_domain}</div>
                        )}
                      </td>

                      {/* Amount */}
                      <td className="py-3 px-4 text-right font-bold text-foreground">
                        {formatCurrency(inv.amount)}
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4">
                        {renderStatusBadge(inv)}
                      </td>

                      {/* Bank Verification */}
                      <td className="py-3 px-4">
                        {inv.bank_account_number ? (
                          <div className="font-mono text-[11px]">
                            {inv.registered_bank_account && inv.bank_account_number !== inv.registered_bank_account ? (
                              <span className="text-rose-600 dark:text-rose-400 font-semibold flex items-center gap-1">
                                <XCircle className="h-3 w-3" />
                                Mismatch: #{inv.bank_account_number}
                              </span>
                            ) : (
                              <span className="text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
                                <CheckCircle2 className="h-3 w-3" />
                                #{inv.bank_account_number}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-muted-foreground text-[11px]">No bank info</span>
                        )}
                      </td>

                      {/* Domain / Sender */}
                      <td className="py-3 px-4">
                        {inv.sender_email ? (
                          <div className="text-[11px] font-mono">
                            {inv.signals?.some((s) => s.signal_type === 'domain_email_spoofing') ? (
                              <span className="text-amber-600 dark:text-amber-400 font-semibold truncate block max-w-[180px]">
                                ⚠️ {inv.sender_email}
                              </span>
                            ) : (
                              <span className="text-muted-foreground truncate block max-w-[180px]">
                                {inv.sender_email}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-muted-foreground text-[11px]">No email</span>
                        )}
                      </td>

                      {/* Tax ID & Address */}
                      <td className="py-3 px-4">
                        {inv.signals?.some((s) => s.signal_type === 'ghost_vendor_shell') ? (
                          <span className="text-yellow-700 dark:text-yellow-400 font-medium text-[11px] flex items-center gap-1">
                            <AlertTriangle className="h-3 w-3" />
                            PO Box / Missing Tax
                          </span>
                        ) : (
                          <span className="text-muted-foreground text-[11px] font-mono">
                            {inv.tax_id ? `ID: ${inv.tax_id}` : 'Verified'}
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-xs"
                            onClick={() => setSelectedAuditInvoice(inv)}
                          >
                            <Eye className="h-3.5 w-3.5 mr-1" />
                            Evidence
                          </Button>
                          {inv.id && (
                            <>
                              {inv.status !== 'quarantined' && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-7 px-2 text-xs border-rose-300 text-rose-700 hover:bg-rose-50"
                                  onClick={() => handleResolve(inv.id!, 'quarantine')}
                                >
                                  Quarantine
                                </Button>
                              )}
                              {!inv.is_clean && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-7 px-2 text-xs border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                                  onClick={() => handleResolve(inv.id!, 'approve_clean')}
                                >
                                  Clear
                                </Button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}

                  {filteredInvoices.length === 0 && (
                    <tr>
                      <td colSpan={8} className="text-center py-12 text-muted-foreground">
                        <div className="flex flex-col items-center justify-center">
                          <ShieldCheck className="h-10 w-10 text-muted-foreground/40 mb-2" />
                          <p className="text-sm font-medium">No invoices match the current filter.</p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            Upload a new document or click "Load Demo Vectors" to test.
                          </p>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Forensic Audit Detail Dialog */}
      <Dialog open={!!selectedAuditInvoice} onOpenChange={(open) => !open && setSelectedAuditInvoice(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          {selectedAuditInvoice && (
            <>
              <DialogHeader>
                <div className="flex items-center justify-between pr-4">
                  <DialogTitle className="text-base font-bold flex items-center gap-2">
                    <ShieldAlert className="h-5 w-5 text-indigo-600" />
                    Forensic Fraud Audit Report
                  </DialogTitle>
                  {renderStatusBadge(selectedAuditInvoice)}
                </div>
                <DialogDescription className="text-xs text-muted-foreground">
                  Deep inspection for Invoice #{selectedAuditInvoice.invoice_number || selectedAuditInvoice.id} from {selectedAuditInvoice.vendor_name}.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 my-2">
                {/* Primary Rationale */}
                <div className="p-3 rounded-lg border border-border/70 bg-muted/40">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground block mb-1">
                    Auditor Summary
                  </span>
                  <p className="text-xs font-medium text-foreground leading-relaxed">
                    {selectedAuditInvoice.reason}
                  </p>
                </div>

                {/* 4 Checks Grid Breakdown */}
                <div className="space-y-3">
                  <span className="text-xs font-semibold text-foreground block">4-Tier Detection Analysis:</span>

                  {/* 1. Vendor Impersonation */}
                  <div className="p-3 rounded-lg border border-border/60 bg-card">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-bold flex items-center gap-1.5">
                        <Landmark className="h-3.5 w-3.5 text-rose-500" />
                        1. Vendor Impersonation (Bank Account Hijack)
                      </span>
                      {selectedAuditInvoice.signals?.some((s) => s.signal_type === 'bank_account_hijack') ? (
                        <Badge variant="destructive" className="text-[10px]">CRITICAL THREAT</Badge>
                      ) : (
                        <Badge variant="outline" className="text-[10px] text-emerald-600 border-emerald-500/40">PASSED</Badge>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs font-mono bg-muted/30 p-2 rounded">
                      <div>
                        <span className="text-muted-foreground block text-[10px]">Invoice Bank Account:</span>
                        <span className="font-semibold text-foreground">{selectedAuditInvoice.bank_account_number || 'Not Stated'}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block text-[10px]">Registered Account:</span>
                        <span className="font-semibold text-foreground">{selectedAuditInvoice.registered_bank_account || 'Not on File'}</span>
                      </div>
                    </div>
                  </div>

                  {/* 2. Domain & Email Spoofing */}
                  <div className="p-3 rounded-lg border border-border/60 bg-card">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-bold flex items-center gap-1.5">
                        <Mail className="h-3.5 w-3.5 text-amber-500" />
                        2. Domain & Email Spoofing (Lookalike Domains)
                      </span>
                      {selectedAuditInvoice.signals?.some((s) => s.signal_type === 'domain_email_spoofing') ? (
                        <Badge variant="destructive" className="text-[10px] bg-amber-600">SPOOFED SENDER</Badge>
                      ) : (
                        <Badge variant="outline" className="text-[10px] text-emerald-600 border-emerald-500/40">PASSED</Badge>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs font-mono bg-muted/30 p-2 rounded">
                      <div>
                        <span className="text-muted-foreground block text-[10px]">Sender Email / Domain:</span>
                        <span className="font-semibold text-foreground truncate block">{selectedAuditInvoice.sender_email || 'Not Stated'}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block text-[10px]">Registered Domain:</span>
                        <span className="font-semibold text-foreground">{selectedAuditInvoice.registered_domain || 'Unregistered'}</span>
                      </div>
                    </div>
                  </div>

                  {/* 3. Ghost Vendors */}
                  <div className="p-3 rounded-lg border border-border/60 bg-card">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-bold flex items-center gap-1.5">
                        <Building className="h-3.5 w-3.5 text-yellow-500" />
                        3. Ghost Vendors (Fake Shell Companies)
                      </span>
                      {selectedAuditInvoice.signals?.some((s) => s.signal_type === 'ghost_vendor_shell') ? (
                        <Badge variant="destructive" className="text-[10px] bg-yellow-600">FLAGGED SHELL</Badge>
                      ) : (
                        <Badge variant="outline" className="text-[10px] text-emerald-600 border-emerald-500/40">PASSED</Badge>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs bg-muted/30 p-2 rounded">
                      <div>
                        <span className="text-muted-foreground block text-[10px]">Tax ID (GST/EIN/VAT):</span>
                        <span className="font-semibold text-foreground font-mono">{selectedAuditInvoice.tax_id || 'Missing / None'}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block text-[10px]">Physical Address:</span>
                        <span className="font-semibold text-foreground truncate block">{selectedAuditInvoice.physical_address || 'Missing'}</span>
                      </div>
                    </div>
                  </div>

                  {/* 4. Historical Spike & Velocity */}
                  <div className="p-3 rounded-lg border border-border/60 bg-card">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-bold flex items-center gap-1.5">
                        <TrendingUp className="h-3.5 w-3.5 text-purple-500" />
                        4. Historical Spike & Velocity Anomalies
                      </span>
                      {selectedAuditInvoice.signals?.some((s) => s.signal_type === 'volume_anomaly') ? (
                        <Badge variant="destructive" className="text-[10px] bg-purple-600">VOLUME SPIKE</Badge>
                      ) : (
                        <Badge variant="outline" className="text-[10px] text-emerald-600 border-emerald-500/40">NORMAL RUN RATE</Badge>
                      )}
                    </div>
                    <div className="text-xs bg-muted/30 p-2 rounded">
                      <span className="text-muted-foreground block text-[10px]">Invoice Amount:</span>
                      <span className="font-bold text-foreground">{formatCurrency(selectedAuditInvoice.amount)}</span>
                    </div>
                  </div>
                </div>

                {/* Recommendations */}
                {selectedAuditInvoice.recommendations?.length > 0 && (
                  <div className="p-3 rounded-lg border border-indigo-500/30 bg-indigo-50/30 dark:bg-indigo-950/20">
                    <span className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 block mb-1">
                      Actionable Recommendations
                    </span>
                    <ul className="list-disc pl-4 text-xs text-foreground space-y-1">
                      {selectedAuditInvoice.recommendations.map((rec, rIdx) => (
                        <li key={rIdx}>{rec}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <DialogFooter className="flex items-center justify-between gap-2 pt-2 border-t border-border/60">
                <div className="flex items-center gap-2">
                  {selectedAuditInvoice.id && (
                    <>
                      {selectedAuditInvoice.status !== 'quarantined' && (
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => handleResolve(selectedAuditInvoice.id!, 'quarantine')}
                        >
                          Quarantine Invoice
                        </Button>
                      )}
                      {!selectedAuditInvoice.is_clean && (
                        <Button
                          variant="default"
                          size="sm"
                          className="bg-emerald-600 hover:bg-emerald-700 text-white"
                          onClick={() => handleResolve(selectedAuditInvoice.id!, 'approve_clean')}
                        >
                          Approve Clean
                        </Button>
                      )}
                    </>
                  )}
                </div>
                <Button variant="outline" size="sm" onClick={() => setSelectedAuditInvoice(null)}>
                  Close
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Register Trusted Vendor Dialog */}
      <Dialog open={newVendorModalOpen} onOpenChange={setNewVendorModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">Register Trusted Vendor Profile</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Define authoritative bank account, routing number, and official domain for automatic fraud verification.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveVendor} className="space-y-3.5 py-2">
            <div>
              <label className="text-xs font-medium text-foreground block mb-1">Vendor Name *</label>
              <Input
                placeholder="e.g. Datadog, Inc."
                value={newVendorForm.name}
                onChange={(e) => setNewVendorForm({ ...newVendorForm, name: e.target.value })}
                className="h-8 text-xs"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-xs font-medium text-foreground block mb-1">Official Domain</label>
                <Input
                  placeholder="e.g. datadoghq.com"
                  value={newVendorForm.official_domain || ''}
                  onChange={(e) => setNewVendorForm({ ...newVendorForm, official_domain: e.target.value })}
                  className="h-8 text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-foreground block mb-1">Official Email</label>
                <Input
                  placeholder="billing@datadoghq.com"
                  value={newVendorForm.official_email || ''}
                  onChange={(e) => setNewVendorForm({ ...newVendorForm, official_email: e.target.value })}
                  className="h-8 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-xs font-medium text-foreground block mb-1">Verified Bank Account #</label>
                <Input
                  placeholder="e.g. 1234567890"
                  value={newVendorForm.bank_account_number || ''}
                  onChange={(e) => setNewVendorForm({ ...newVendorForm, bank_account_number: e.target.value })}
                  className="h-8 text-xs font-mono"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-foreground block mb-1">Routing Number / IFSC</label>
                <Input
                  placeholder="e.g. 121000358"
                  value={newVendorForm.bank_routing_number || ''}
                  onChange={(e) => setNewVendorForm({ ...newVendorForm, bank_routing_number: e.target.value })}
                  className="h-8 text-xs font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-xs font-medium text-foreground block mb-1">Tax ID (EIN / GSTIN / VAT)</label>
                <Input
                  placeholder="e.g. 27-0402128"
                  value={newVendorForm.tax_id || ''}
                  onChange={(e) => setNewVendorForm({ ...newVendorForm, tax_id: e.target.value })}
                  className="h-8 text-xs font-mono"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-foreground block mb-1">6M Historical Avg ($)</label>
                <Input
                  type="number"
                  placeholder="3000"
                  value={newVendorForm.historical_avg_amount || ''}
                  onChange={(e) => setNewVendorForm({ ...newVendorForm, historical_avg_amount: parseFloat(e.target.value) || 0 })}
                  className="h-8 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-foreground block mb-1">Physical Street Address</label>
              <Input
                placeholder="101 Townsend St, San Francisco, CA 94107"
                value={newVendorForm.physical_address || ''}
                onChange={(e) => setNewVendorForm({ ...newVendorForm, physical_address: e.target.value })}
                className="h-8 text-xs"
              />
            </div>

            <DialogFooter className="pt-3">
              <Button type="button" variant="outline" size="sm" onClick={() => setNewVendorModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" className="bg-indigo-600 hover:bg-indigo-700 text-white">
                Save Vendor
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
