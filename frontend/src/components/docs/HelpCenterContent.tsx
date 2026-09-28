import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Info,
  ShieldCheck,
  Percent,
  Receipt,
  FileText,
  Landmark,
  Bot,
  Users,
  Building2,
  CreditCard,
  Search,
  Sparkles,
  HelpCircle,
  Clock,
  LayoutDashboard,
  Bell,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  GLOSSARY_TERMS,
  TEAM_ROLES_TABLE,
  PLANS_COMPARISON_TABLE,
} from './docsData'
import { WorkflowSimulator } from './WorkflowSimulator'
import { ShortfallCalculator } from './ShortfallCalculator'
import { SupportContactCard } from './SupportContactCard'

interface HelpCenterContentProps {
  activeSection: string
  searchQuery: string
  onSelectSection?: (sectionId: string) => void
}

export function HelpCenterContent({
  activeSection,
  searchQuery,
}: HelpCenterContentProps) {
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null)

  const toggleFaq = (idx: number) => {
    setOpenFaqIndex((prev) => (prev === idx ? null : idx))
  }

  // If user searched for something, check if any section matches
  const hasSearch = searchQuery.trim().length > 0
  const lowerQuery = searchQuery.toLowerCase().trim()

  return (
    <div className="space-y-8">
      {/* ------------------------------------------------------------- */}
      {/* 1. GETTING STARTED & DASHBOARD                                 */}
      {/* ------------------------------------------------------------- */}
      {(activeSection === 'getting-started' || (hasSearch && 'getting started dashboard overview'.includes(lowerQuery))) && (
        <section id="getting-started" className="space-y-6">
          <div className="border-b pb-4">
            <Badge variant="outline" className="text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800 text-[10px] mb-1">
              GETTING STARTED
            </Badge>
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              What is SynaptiFi and How Does It Work?
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              SynaptiFi is your autonomous finance operations assistant that connects vendor bills to bank statement transactions.
            </p>
          </div>

          <Card className="border-border shadow-xs">
            <CardHeader className="p-5 pb-3">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-indigo-600" />
                <span>The Core Concept in Simple Terms</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 pt-0 space-y-3 text-xs leading-relaxed text-muted-foreground">
              <p>
                Every business receives bills from vendors (such as software subscriptions, consulting fees, or supplier invoices) and pays them through bank transfers or payment processors. Reconciling means proving that a bill was actually paid by matching it to a bank deposit or withdrawal.
              </p>
              <div className="p-3.5 rounded-xl bg-muted/50 border border-border/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-foreground font-medium text-center sm:text-left">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-indigo-600 shrink-0" />
                  <span>1. Upload Invoices</span>
                </div>
                <ArrowRight className="h-4 w-4 text-muted-foreground hidden sm:block" />
                <div className="flex items-center gap-2">
                  <Landmark className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>2. Import Bank Statement</span>
                </div>
                <ArrowRight className="h-4 w-4 text-muted-foreground hidden sm:block" />
                <div className="flex items-center gap-2">
                  <Bot className="h-4 w-4 text-purple-600 shrink-0" />
                  <span>3. AI Matches &amp; Reconciles</span>
                </div>
                <ArrowRight className="h-4 w-4 text-muted-foreground hidden sm:block" />
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>4. Paid &amp; Audited</span>
                </div>
              </div>
              <p>
                SynaptiFi automatically reads your invoices, compares them against your bank deposits, absorbs normal bank wire fees, and brings any discrepancies (like partial payments or fee overages) into an easy review screen for your one-click approval.
              </p>
            </CardContent>
          </Card>

          {/* First-time Account Setup */}
          <Card className="border-border shadow-xs">
            <CardHeader className="p-5 pb-3">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>First-Time Setup: 8 Simple Steps</span>
              </CardTitle>
              <CardDescription className="text-xs">
                Follow this checklist when you first create your SynaptiFi account.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-5 pt-0">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {[
                  { step: '1', title: 'Check Your Organization', desc: 'Click Subscription & Plans in the sidebar to review your active trial or plan allowances.' },
                  { step: '2', title: 'Verify Your Legal Entity', desc: 'Click Legal Entities (/settings/companies) to confirm your default company currency (USD, EUR, GBP, INR).' },
                  { step: '3', title: 'Upload Your First Invoice', desc: 'Go to Invoices, click Upload Invoice, and drag in a PDF bill from a vendor.' },
                  { step: '4', title: 'Import Bank Transactions', desc: 'Go to Bank Ledger, click Upload Bank Statement, and drop in a bank statement CSV or PDF.' },
                  { step: '5', title: 'Run AI Reconciliation', desc: 'Go to AI Reconciliation and click the purple Run AI Reconcile button.' },
                  { step: '6', title: 'Watch Matches Turn Green', desc: 'Matching invoices turn green and are marked as Paid automatically.' },
                  { step: '7', title: 'Inspect Exception Escrow', desc: 'Check the Exception Invoices table on the Reconciliation page for any fee differences.' },
                  { step: '8', title: '1-Click Approve or Adjust', desc: 'Click Review to approve an authorized fee deduction or record a partial payment.' },
                ].map((item) => (
                  <div key={item.step} className="p-3 rounded-xl border border-border/70 bg-card/60 space-y-1">
                    <div className="flex items-center gap-2 font-semibold text-foreground">
                      <span className="h-5 w-5 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 font-mono text-[11px] flex items-center justify-center shrink-0">
                        {item.step}
                      </span>
                      <span>{item.title}</span>
                    </div>
                    <p className="text-muted-foreground text-[11px] pl-7">{item.desc}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Understanding Dashboard */}
          <Card className="border-border shadow-xs">
            <CardHeader className="p-5 pb-3">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <LayoutDashboard className="h-4 w-4 text-indigo-600" />
                <span>Understanding Your Dashboard</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 pt-0 space-y-3 text-xs text-muted-foreground">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl border border-border/70 bg-muted/30 space-y-1">
                  <div className="font-semibold text-foreground flex items-center justify-between">
                    <span>Total Invoiced Volume</span>
                    <Badge variant="outline" className="text-[10px]">KPI Card</Badge>
                  </div>
                  <p className="text-[11px]">The total dollar value of all bills currently tracked in your account across all vendors.</p>
                </div>
                <div className="p-3 rounded-xl border border-border/70 bg-muted/30 space-y-1">
                  <div className="font-semibold text-foreground flex items-center justify-between">
                    <span>Reconciled / Paid Amount</span>
                    <Badge variant="secondary" className="text-[10px] text-emerald-700 dark:text-emerald-300">Settled</Badge>
                  </div>
                  <p className="text-[11px]">How much money has been fully verified and paired against bank statement deposits, plus your Reconciliation Rate %.</p>
                </div>
                <div className="p-3 rounded-xl border border-border/70 bg-muted/30 space-y-1">
                  <div className="font-semibold text-foreground flex items-center justify-between">
                    <span>Pending Reconciliation</span>
                    <Badge variant="outline" className="text-[10px] text-amber-600 border-amber-300">Awaiting</Badge>
                  </div>
                  <p className="text-[11px]">Bills that are active and awaiting payments to be uploaded and matched from your bank account.</p>
                </div>
                <div className="p-3 rounded-xl border border-border/70 bg-muted/30 space-y-1">
                  <div className="font-semibold text-foreground flex items-center justify-between">
                    <span>Exceptions / Discrepancies</span>
                    <Badge variant="destructive" className="text-[10px]">Action Needed</Badge>
                  </div>
                  <p className="text-[11px]">Bills held in escrow because a wire fee exceeded limits, a partial payment was received, or an overpayment occurred.</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 2. INVOICES                                                    */}
      {/* ------------------------------------------------------------- */}
      {(activeSection === 'invoices' || (hasSearch && 'invoices upload bulk status general payment terms'.includes(lowerQuery))) && (
        <section id="invoices" className="space-y-6">
          <div className="border-b pb-4">
            <Badge variant="outline" className="text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800 text-[10px] mb-1">
              INVOICE OPERATIONS
            </Badge>
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              Managing &amp; Uploading Invoices
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              How to add vendor bills, understand extraction, apply payment credit terms, and interpret invoice statuses.
            </p>
          </div>

          <Card className="border-border shadow-xs">
            <CardHeader className="p-5 pb-3">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <FileText className="h-4 w-4 text-indigo-600" />
                <span>How to Upload Invoices (Single &amp; Bulk)</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 pt-0 space-y-4 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-indigo-100 dark:border-indigo-900/40 bg-indigo-50/40 dark:bg-indigo-950/20 space-y-2">
                  <div className="font-bold text-foreground flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-indigo-600" />
                    <span>Single Invoice Upload</span>
                  </div>
                  <ol className="list-decimal pl-4 space-y-1 text-muted-foreground text-[11px]">
                    <li>Navigate to <strong>Invoices</strong> (<Link to="/invoices" className="text-indigo-600 underline">/invoices</Link>).</li>
                    <li>Click the blue <strong>Upload Invoice</strong> button in the top right.</li>
                    <li>Drop your PDF, PNG, JPG, or CSV invoice document.</li>
                    <li>SynaptiFi automatically extracts the vendor name, invoice number, amount, due date, and taxes in 3–5 seconds.</li>
                    <li>Click <strong>Save Invoice</strong>.</li>
                  </ol>
                </div>

                <div className="p-4 rounded-xl border border-border bg-card space-y-2">
                  <div className="font-bold text-foreground flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-emerald-600" />
                    <span>Bulk Multi-Page PDF Ingestion</span>
                  </div>
                  <ol className="list-decimal pl-4 space-y-1 text-muted-foreground text-[11px]">
                    <li>On the Invoices page, click <strong>Bulk Upload</strong>.</li>
                    <li>Select a multi-page PDF document containing multiple vendor bills.</li>
                    <li>SynaptiFi reads every page concurrently, identifies where each invoice begins and ends, and extracts all bills into your register together.</li>
                    <li>Review the parsed batch in the table.</li>
                  </ol>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-300 flex items-start gap-2.5">
                <Info className="h-4 w-4 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">Supported File Formats:</span>
                  <p className="text-[11px] mt-0.5 text-amber-800 dark:text-amber-400">
                    PDF (native or scanned), PNG, JPG, JPEG, and CSV/Excel spreadsheets up to 25MB per document.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* General vs Payment Terms */}
          <Card className="border-border shadow-xs">
            <CardHeader className="p-5 pb-3">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Clock className="h-4 w-4 text-indigo-600" />
                <span>Invoice Types: General vs Payment Terms</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 pt-0 space-y-3 text-xs text-muted-foreground leading-relaxed">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl border border-border/80 bg-muted/30 space-y-1.5">
                  <Badge variant="outline" className="text-xs">General Invoice</Badge>
                  <p className="text-[11px]">
                    A standard vendor bill without scheduled credit terms. Expected to reconcile immediately once the matching bank deposit is imported.
                  </p>
                </div>
                <div className="p-3.5 rounded-xl border border-border/80 bg-muted/30 space-y-1.5">
                  <Badge variant="secondary" className="text-xs">Payment Terms (Net 15 / 30 / 60 / 90)</Badge>
                  <p className="text-[11px]">
                    A bill governed by vendor credit terms. You can click <strong>Edit Terms</strong> to set Net 30, and SynaptiFi will calculate the due date automatically and schedule a reconciliation check right before the due date.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Invoice Statuses */}
          <Card className="border-border shadow-xs">
            <CardHeader className="p-5 pb-3">
              <CardTitle className="text-sm font-bold">
                Invoice Statuses: What They Mean &amp; What to Do
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 pt-0">
              <div className="divide-y divide-border text-xs">
                {[
                  {
                    status: 'Pending',
                    badgeVariant: 'outline',
                    color: 'text-amber-600 border-amber-300',
                    meaning: 'Invoice has been uploaded and verified, but no matching bank deposit has been paired with it yet.',
                    action: 'No action required right now. Import your bank statement and click Run AI Reconcile.',
                  },
                  {
                    status: 'Paid',
                    badgeVariant: 'secondary',
                    color: 'text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40',
                    meaning: 'The invoice has been completely matched and verified against bank deposits. The balance is settled.',
                    action: 'No action needed. The invoice is reconciled and locked.',
                  },
                  {
                    status: 'Exception Review',
                    badgeVariant: 'destructive',
                    color: 'text-rose-700 bg-rose-50 dark:bg-rose-950/40',
                    meaning: 'SynaptiFi found a candidate payment, but there is a discrepancy (such as a wire fee deduction or partial deposit).',
                    action: 'Click the blue Review button to inspect the difference and click Approve & Mark Paid or Accept Partial Match.',
                  },
                  {
                    status: 'Rejected',
                    badgeVariant: 'outline',
                    color: 'text-slate-500 border-slate-300',
                    meaning: 'The invoice was identified as a duplicate, fraudulent, or voided by a reviewer.',
                    action: 'Rejected invoices are excluded from payable liabilities and preserved only for audit history.',
                  },
                ].map((item) => (
                  <div key={item.status} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="w-36 shrink-0">
                      <Badge variant="outline" className={`text-xs font-semibold ${item.color}`}>
                        {item.status}
                      </Badge>
                    </div>
                    <div className="flex-1 text-[11px] text-muted-foreground pr-2">
                      <span className="font-medium text-foreground">Meaning: </span>{item.meaning}
                    </div>
                    <div className="w-64 shrink-0 text-[11px] text-indigo-700 dark:text-indigo-400 bg-indigo-50/50 dark:bg-indigo-950/30 p-2 rounded-lg">
                      <span className="font-semibold">Next step: </span>{item.action}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </section>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 3. TAX SYSTEM & SUBTOTAL MATCHING                             */}
      {/* ------------------------------------------------------------- */}
      {(activeSection === 'tax' || (hasSearch && 'tax subtotal gst vat gst/vat gross net matching'.includes(lowerQuery))) && (
        <section id="tax" className="space-y-6">
          <div className="border-b pb-4">
            <Badge variant="outline" className="text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800 text-[10px] mb-1">
              TAX SYSTEM &amp; RECONCILIATION
            </Badge>
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              Tax Handling &amp; Net Subtotal Matching
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              How SynaptiFi detects GST/VAT and why bank payments are reconciled against the net pre-tax subtotal.
            </p>
          </div>

          <Card className="border-border shadow-xs">
            <CardHeader className="p-5 pb-3">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Receipt className="h-4 w-4 text-indigo-600" />
                <span>The Net Subtotal Matching Rule</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 pt-0 space-y-4 text-xs leading-relaxed text-muted-foreground">
              <p>
                In business transactions, bills frequently include sales tax, VAT, or GST. However, many enterprise clients remit payments <strong>net of withholding taxes</strong>, or companies pay the vendor subtotal while remitting taxes directly to the government.
              </p>

              <div className="p-4 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/60 dark:bg-indigo-950/30 text-foreground space-y-2">
                <div className="font-bold flex items-center gap-2 text-indigo-900 dark:text-indigo-300">
                  <Sparkles className="h-4 w-4 text-indigo-600" />
                  <span>Realistic Tax Example:</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-xs">
                  <div className="p-2 rounded-lg bg-card border">
                    <span className="text-[10px] text-muted-foreground block font-sans">Pre-Tax Subtotal</span>
                    <span className="font-bold text-foreground text-sm">$1,000.00</span>
                  </div>
                  <div className="p-2 rounded-lg bg-card border">
                    <span className="text-[10px] text-muted-foreground block font-sans">Tax (18% GST)</span>
                    <span className="font-bold text-amber-600 text-sm">$180.00</span>
                  </div>
                  <div className="p-2 rounded-lg bg-card border">
                    <span className="text-[10px] text-muted-foreground block font-sans">Legal Gross Total</span>
                    <span className="font-bold text-indigo-600 text-sm">$1,180.00</span>
                  </div>
                </div>
                <p className="text-[11px] text-muted-foreground pt-1">
                  <strong>What happens during reconciliation:</strong> When your bank statement shows a payment of <strong>$1,000.00</strong> to this vendor, SynaptiFi recognizes that tax is applied and matches against the <strong>$1,000.00 Subtotal</strong>. The invoice is marked as <strong>Paid</strong>! The original $1,180.00 gross total remains safely recorded in your tax history.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-muted/60 border text-[11px] text-muted-foreground">
                <span className="font-semibold text-foreground">Where to view tax invoices: </span>
                Click <strong>Tax System</strong> (<Link to="/tax-system" className="text-indigo-600 underline">/tax-system</Link>) in the sidebar to view your complete tax register, filter by Tax Type (GST, VAT, Sales Tax), or manually apply/remove taxes.
              </div>
            </CardContent>
          </Card>
        </section>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 4. BANK TRANSACTIONS                                          */}
      {/* ------------------------------------------------------------- */}
      {(activeSection === 'bank-ledger' || (hasSearch && 'bank ledger transactions statement import csv deposit'.includes(lowerQuery))) && (
        <section id="bank-ledger" className="space-y-6">
          <div className="border-b pb-4">
            <Badge variant="outline" className="text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800 text-[10px] mb-1">
              BANK LEDGER
            </Badge>
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              Bank Transactions &amp; Statement Import
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              Your official record of bank deposits, wire transfers, and statement lines.
            </p>
          </div>

          <Card className="border-border shadow-xs">
            <CardHeader className="p-5 pb-3">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Landmark className="h-4 w-4 text-indigo-600" />
                <span>How to Import Bank Statements</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 pt-0 space-y-4 text-xs">
              <ol className="list-decimal pl-4 space-y-2 text-muted-foreground text-[11px]">
                <li>Navigate to <strong>Bank Ledger</strong> (<Link to="/ledger" className="text-indigo-600 underline">/ledger</Link>) in the sidebar.</li>
                <li>Click the blue <strong>Upload Bank Statement</strong> button at the top.</li>
                <li>Select your file: CSV, Excel (.xlsx), PDF, or scanned bank statement images.</li>
                <li>SynaptiFi automatically reads Date, Reference ID, Memo Description, and Received Amount.</li>
                <li>The imported transactions appear in your ledger as <strong>Available (Unmatched)</strong>, ready to be paired with invoices.</li>
              </ol>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div className="p-3 rounded-xl border border-border bg-card space-y-1">
                  <Badge variant="outline" className="text-amber-600 border-amber-300 text-xs">Available (Unmatched)</Badge>
                  <p className="text-[11px] text-muted-foreground">The deposit is in your bank ledger and has not yet been allocated to an invoice.</p>
                </div>
                <div className="p-3 rounded-xl border border-border bg-card space-y-1">
                  <Badge variant="secondary" className="text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-xs">Reconciled (Matched)</Badge>
                  <p className="text-[11px] text-muted-foreground">The deposit is verified and locked to an invoice. It cannot be accidentally reused.</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 5. AI RECONCILIATION ENGINE                                   */}
      {/* ------------------------------------------------------------- */}
      {(activeSection === 'reconciliation' || (hasSearch && 'ai reconciliation matching fee protocol shortfall batch tolerance'.includes(lowerQuery))) && (
        <section id="reconciliation" className="space-y-6">
          <div className="border-b pb-4">
            <Badge variant="outline" className="text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800 text-[10px] mb-1">
              AI MATCHING CORE
            </Badge>
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              Autonomous AI Reconciliation &amp; 5-Layer Fee Protocol
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              How SynaptiFi reconciles bills with bank deposits, manages batch sizes, and absorbs acceptable bank fees.
            </p>
          </div>

          <Card className="border-border shadow-xs">
            <CardHeader className="p-5 pb-3">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Bot className="h-4 w-4 text-indigo-600" />
                <span>How to Run AI Reconciliation (Step-by-Step)</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 pt-0 space-y-3 text-xs leading-relaxed text-muted-foreground">
              <ol className="list-decimal pl-4 space-y-1.5 text-[11px]">
                <li>Navigate to <strong>AI Reconciliation</strong> (<Link to="/reconciliation" className="text-indigo-600 underline">/reconciliation</Link>).</li>
                <li>Click the purple <strong>Run AI Reconcile</strong> button at the top.</li>
                <li>(Optional) Enter custom fee instructions in the prompt box (e.g. *"Allow wire fees up to $30"*).</li>
                <li>Click <strong>Start Reconciliation</strong>.</li>
                <li>Review the completion banner showing how many invoices were marked <strong>Paid</strong> and how many are in <strong>Exception Review</strong>.</li>
              </ol>

              <div className="p-3.5 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/50 dark:bg-indigo-950/20 text-foreground">
                <span className="font-semibold block text-xs mb-1">Batch Size vs Monthly Plan Allowance:</span>
                <p className="text-[11px] text-muted-foreground">
                  Running AI Reconcile processes a batch of up to <strong>100 invoices at a time</strong> for safety. If you have 1,000 pending bills, the first run evaluates 100, leaving 900 pending. You can click the button again for the next batch! Batch size is an execution limit, not your monthly subscription quota.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Interactive Fee Shortfall Calculator */}
          <ShortfallCalculator />

          {/* Live Workflow Animation */}
          <WorkflowSimulator />
        </section>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 6. EXCEPTION REVIEW                                           */}
      {/* ------------------------------------------------------------- */}
      {(activeSection === 'exceptions' || (hasSearch && 'exception review dispute approve reject human review email'.includes(lowerQuery))) && (
        <section id="exceptions" className="space-y-6">
          <div className="border-b pb-4">
            <Badge variant="outline" className="text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800 text-[10px] mb-1">
              HUMAN-IN-THE-LOOP
            </Badge>
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              Exception Review &amp; Discrepancy Resolution
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              Reviewing differences, approving authorized deductions, and drafting plain-text vendor inquiry emails.
            </p>
          </div>

          <Card className="border-border shadow-xs">
            <CardHeader className="p-5 pb-3">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <span>What is an Exception?</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 pt-0 space-y-3 text-xs leading-relaxed text-muted-foreground">
              <p>
                An exception is an invoice where SynaptiFi detected a potential match, but an amount difference, fee deduction, or partial payment exceeded automatic thresholds. SynaptiFi never guesses on ambiguous records—it places them in the <strong>Exception Invoices</strong> escrow on the Reconciliation page for your sign-off.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                <div className="p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/20 space-y-1">
                  <div className="font-bold text-emerald-800 dark:text-emerald-300">Approve &amp; Mark Paid</div>
                  <p className="text-[11px] text-muted-foreground">
                    Use when the difference is an acceptable fee or discount. The invoice immediately becomes Paid, and the bank transaction is locked.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/40 dark:bg-indigo-950/20 space-y-1">
                  <div className="font-bold text-indigo-800 dark:text-indigo-300">Accept Partial Match</div>
                  <p className="text-[11px] text-muted-foreground">
                    Use when the deposit is an installment. Credits the money received, retains active balance tracking, and creates a reminder.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50/40 dark:bg-rose-950/20 space-y-1">
                  <div className="font-bold text-rose-800 dark:text-rose-300">Reject Candidate / Dispute</div>
                  <p className="text-[11px] text-muted-foreground">
                    Use if the payment does not belong to this invoice. Frees up the bank transaction. <em>Does NOT delete the invoice!</em>
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-muted/60 border text-[11px] text-foreground font-medium">
                💡 <strong>Generating Vendor Inquiry Emails:</strong> In the Exception Review window, click <strong>Generate Vendor Email</strong> to produce a clean, professional, plain-text email quoting the exact invoice number, amount billed, and shortfall to email your vendor.
              </div>
            </CardContent>
          </Card>
        </section>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 7. SPLIT & PARTIAL PAYMENTS                                   */}
      {/* ------------------------------------------------------------- */}
      {(activeSection === 'splits-partials' || (hasSearch && 'split partial multi tranche installment remainder balance'.includes(lowerQuery))) && (
        <section id="splits-partials" className="space-y-6">
          <div className="border-b pb-4">
            <Badge variant="outline" className="text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800 text-[10px] mb-1">
              SPLIT &amp; PARTIAL WORKFLOWS
            </Badge>
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              Split Payments &amp; Partial Match Tracking
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              How to handle multi-deposit settlements and track ongoing installment balances.
            </p>
          </div>

          <Card className="border-border shadow-xs">
            <CardHeader className="p-5 pb-3">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Percent className="h-4 w-4 text-indigo-600" />
                <span>Split Payments ($200 = $80 + $120 Example)</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 pt-0 space-y-3 text-xs leading-relaxed text-muted-foreground">
              <p>
                Real-world customers frequently remit payments in split tranches (such as a 40% deposit and a 60% balance). SynaptiFi automatically scans your unmatched bank transactions for combinations of 2 to 5 deposits that equal an open invoice.
              </p>
              <div className="p-3.5 rounded-xl border bg-muted/30 space-y-1.5">
                <span className="font-semibold text-foreground text-xs">How to approve a split match:</span>
                <ol className="list-decimal pl-4 space-y-1 text-[11px]">
                  <li>Navigate to <strong>Split Matching</strong> (<Link to="/split-reconciliation" className="text-indigo-600 underline">/split-reconciliation</Link>).</li>
                  <li>Review candidate bundles showing the target bill and candidate bank deposits.</li>
                  <li>Verify that both transactions belong to the same vendor.</li>
                  <li>Click <strong>Approve &amp; Apply Split Match</strong>. Both transactions lock, and the invoice is marked Paid.</li>
                </ol>
              </div>
              <p className="text-[11px] text-amber-700 dark:text-amber-400 font-medium">
                🛡️ <strong>Safety Rule:</strong> SynaptiFi strictly forbids aggregating transactions from different vendors to protect ledger integrity.
              </p>
            </CardContent>
          </Card>

          <Card className="border-border shadow-xs">
            <CardHeader className="p-5 pb-3">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Clock className="h-4 w-4 text-indigo-600" />
                <span>Partial Payments ($1,000 Bill with $600 Deposit)</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 pt-0 space-y-3 text-xs leading-relaxed text-muted-foreground">
              <p>
                When a payment of $600 arrives for a $1,000 invoice:
              </p>
              <ul className="list-disc pl-4 space-y-1 text-[11px]">
                <li>Open <strong>Partial Matching</strong> (<Link to="/partial-matching" className="text-indigo-600 underline">/partial-matching</Link>).</li>
                <li>Click <strong>Accept Partial Match</strong>.</li>
                <li>SynaptiFi credits the $600.00, updates the remaining balance to $400.00, and keeps the bill active under review.</li>
                <li>An automated payment reminder is generated for the remaining $400.00.</li>
              </ul>
            </CardContent>
          </Card>
        </section>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 8. DUPLICATE DETECTION                                        */}
      {/* ------------------------------------------------------------- */}
      {(activeSection === 'duplicates' || (hasSearch && 'duplicate detection auditor collision double bill'.includes(lowerQuery))) && (
        <section id="duplicates" className="space-y-6">
          <div className="border-b pb-4">
            <Badge variant="outline" className="text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800 text-[10px] mb-1">
              AUDIT &amp; INTEGRITY
            </Badge>
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              Duplicate Detection &amp; Auto-Resolution
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              Preventing double-payments and accidental double-allocations in your bank ledger.
            </p>
          </div>

          <Card className="border-border shadow-xs">
            <CardHeader className="p-5 pb-3">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-indigo-600" />
                <span>How to Review &amp; Resolve Duplicates</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 pt-0 space-y-3 text-xs leading-relaxed text-muted-foreground">
              <p>
                Go to <strong>Duplicate Review</strong> (<Link to="/duplicates" className="text-indigo-600 underline">/duplicates</Link>). SynaptiFi groups suspected duplicates side by side with confidence ratings.
              </p>
              <div className="p-3 rounded-xl bg-muted/40 border text-[11px]">
                <span className="font-semibold text-foreground">1-Click Auto-Resolve: </span>
                Click <strong>Auto-Resolve Duplicate Matches</strong> to retain the verified original invoice match and automatically unlink conflicting duplicate entries back to human review.
              </div>
            </CardContent>
          </Card>
        </section>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 9. SEARCH & AI CFO                                            */}
      {/* ------------------------------------------------------------- */}
      {(activeSection === 'search-cfo' || (hasSearch && 'search find invoice ai cfo hinglish hindi forecast treasury'.includes(lowerQuery))) && (
        <section id="search-cfo" className="space-y-6">
          <div className="border-b pb-4">
            <Badge variant="outline" className="text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800 text-[10px] mb-1">
              NATURAL LANGUAGE INTELLIGENCE
            </Badge>
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              Conversational Search &amp; AI CFO
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              Ask questions in plain English, Hindi, or Hinglish, and test 13-week cash flow scenarios.
            </p>
          </div>

          <Card className="border-border shadow-xs">
            <CardHeader className="p-5 pb-3">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Search className="h-4 w-4 text-indigo-600" />
                <span>Search Agent: Direct Records vs Related Context</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 pt-0 space-y-3 text-xs leading-relaxed text-muted-foreground">
              <p>
                When you ask about a transaction (e.g. <em>"Has invoice #1042 been paid?"</em>), SynaptiFi gives you:
              </p>
              <ul className="list-disc pl-4 space-y-1 text-[11px]">
                <li><strong>Direct Records (Primary):</strong> The exact invoice or deposit you asked about. Status and totals are calculated strictly from this record.</li>
                <li><strong>Related Records (Context Only):</strong> Other bills from the same vendor shown below for your reference. Related records <em>never</em> mutate primary totals.</li>
              </ul>
              <div className="p-3 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-800 text-[11px] text-foreground">
                <strong>Try Asking:</strong>
                <div className="mt-1 font-mono text-[10px] text-muted-foreground space-y-0.5">
                  <div>• "Has Cloudflare invoice #4091 cleared?"</div>
                  <div>• "Show me all unpaid bills due next week"</div>
                  <div>• "Kya sabhi invoices approve ho gayi hai?"</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 10. ALERTS & REMINDERS                                        */}
      {/* ------------------------------------------------------------- */}
      {(activeSection === 'alerts-reminders' || (hasSearch && 'alerts reminders due date sla 48h calendar'.includes(lowerQuery))) && (
        <section id="alerts-reminders" className="space-y-6">
          <div className="border-b pb-4">
            <Badge variant="outline" className="text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800 text-[10px] mb-1">
              REMINDERS &amp; SLAS
            </Badge>
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              Alerts, Due Dates &amp; Vendor Reminders
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              Automatic 48-hour exception SLA timers and vendor payment schedule reminders.
            </p>
          </div>

          <Card className="border-border shadow-xs">
            <CardHeader className="p-5 pb-3">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Bell className="h-4 w-4 text-indigo-600" />
                <span>How Alerts &amp; Reminders Work</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 pt-0 space-y-3 text-xs leading-relaxed text-muted-foreground">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl border bg-card space-y-1">
                  <span className="font-semibold text-foreground text-xs">Alert Center (/alerts)</span>
                  <p className="text-[11px]">
                    Tracks 48-hour exception timers. If an invoice difference is not reviewed within 48 hours, it escalates to High Priority.
                  </p>
                </div>
                <div className="p-3.5 rounded-xl border bg-card space-y-1">
                  <span className="font-semibold text-foreground text-xs">Reminders (/reminders)</span>
                  <p className="text-[11px]">
                    Chronological schedule of vendor payment deadlines and outstanding partial balances. You can click <strong>Send Reminder Notice</strong> to email the vendor.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 11. TEAM, ROLES & COMPANIES                                   */}
      {/* ------------------------------------------------------------- */}
      {(activeSection === 'team-companies' || (hasSearch && 'team roles permissions companies legal entities invite'.includes(lowerQuery))) && (
        <section id="team-companies" className="space-y-6">
          <div className="border-b pb-4">
            <Badge variant="outline" className="text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800 text-[10px] mb-1">
              ACCESS &amp; GOVERNANCE
            </Badge>
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              Team Roles, Permissions &amp; Legal Entities
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              Invite team members, assign clear roles, and manage multiple legal entities.
            </p>
          </div>

          <Card className="border-border shadow-xs">
            <CardHeader className="p-5 pb-3">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Users className="h-4 w-4 text-indigo-600" />
                <span>The 6 Built-In Roles</span>
              </CardTitle>
              <CardDescription className="text-xs">
                Every role has distinct permissions to ensure clear separation of duties.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-5 pt-0">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b text-muted-foreground text-[11px]">
                      <th className="pb-2 font-semibold">Role Name</th>
                      <th className="pb-2 font-semibold">Intended For</th>
                      <th className="pb-2 font-semibold">What They Can Do</th>
                      <th className="pb-2 font-semibold">Restrictions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {TEAM_ROLES_TABLE.map((r) => (
                      <tr key={r.role} className="hover:bg-muted/30">
                        <td className="py-2.5 font-bold text-foreground">{r.role}</td>
                        <td className="py-2.5 text-muted-foreground text-[11px]">{r.intendedFor}</td>
                        <td className="py-2.5 text-emerald-700 dark:text-emerald-300 text-[11px] pr-2">{r.canDo}</td>
                        <td className="py-2.5 text-rose-700 dark:text-rose-400 text-[11px]">{r.cannotDo}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border shadow-xs">
            <CardHeader className="p-5 pb-3">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Building2 className="h-4 w-4 text-indigo-600" />
                <span>Managing Multiple Companies (Legal Entities)</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 pt-0 space-y-3 text-xs leading-relaxed text-muted-foreground">
              <p>
                SynaptiFi allows you to manage up to 10 independent legal entities under one master organization on the Business Plan.
              </p>
              <div className="p-3 rounded-xl bg-muted/40 border text-[11px]">
                <span className="font-semibold text-foreground">How to switch companies: </span>
                Click the <strong>Company Dropdown</strong> in the top navigation bar at any time to instantly switch your entire workspace between legal subsidiaries.
              </div>
            </CardContent>
          </Card>
        </section>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 12. BILLING & SUBSCRIPTION PLANS                              */}
      {/* ------------------------------------------------------------- */}
      {(activeSection === 'billing' || (hasSearch && 'billing plans upgrade pricing starter pro business enterprise quota'.includes(lowerQuery))) && (
        <section id="billing" className="space-y-6">
          <div className="border-b pb-4">
            <Badge variant="outline" className="text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800 text-[10px] mb-1">
              SUBSCRIPTION &amp; QUOTAS
            </Badge>
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              Subscription Plans &amp; Processing Limits
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              Transparent pricing tiers, monthly invoice meters, and payment portal access.
            </p>
          </div>

          <Card className="border-border shadow-xs">
            <CardHeader className="p-5 pb-3">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-indigo-600" />
                <span>Subscription Plans Comparison</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 pt-0">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b text-muted-foreground text-[11px]">
                      <th className="pb-2 font-semibold">Plan</th>
                      <th className="pb-2 font-semibold">Price</th>
                      <th className="pb-2 font-semibold">Invoice Limit</th>
                      <th className="pb-2 font-semibold">Companies</th>
                      <th className="pb-2 font-semibold">Team Seats</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60 text-[11px]">
                    {PLANS_COMPARISON_TABLE.map((p) => (
                      <tr key={p.plan} className="hover:bg-muted/30">
                        <td className="py-2.5 font-bold text-foreground">{p.plan}</td>
                        <td className="py-2.5 text-muted-foreground">{p.price}</td>
                        <td className="py-2.5 font-semibold text-indigo-600 dark:text-indigo-400">{p.invoices}</td>
                        <td className="py-2.5">{p.companies}</td>
                        <td className="py-2.5">{p.seats}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </section>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 13. VISUAL WORKFLOWS                                          */}
      {/* ------------------------------------------------------------- */}
      {(activeSection === 'workflows' || (hasSearch && 'workflow visual roadmap steps process'.includes(lowerQuery))) && (
        <section id="workflows" className="space-y-6">
          <div className="border-b pb-4">
            <Badge variant="outline" className="text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800 text-[10px] mb-1">
              VISUAL ROADMAPS
            </Badge>
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              Common Visual Workflows
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              Step-by-step visual flows showing how invoices move through the system.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl border bg-card space-y-2">
              <span className="font-bold text-foreground text-xs flex items-center gap-1.5">
                <FileText className="h-4 w-4 text-indigo-600" />
                <span>Workflow 1: Process a New Bill</span>
              </span>
              <p className="text-muted-foreground text-[11px]">Upload PDF &rarr; AI extracts details &rarr; Tax detected &rarr; Status becomes Pending.</p>
            </div>

            <div className="p-4 rounded-xl border bg-card space-y-2">
              <span className="font-bold text-foreground text-xs flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>Workflow 2: Exact 1:1 Reconciliation</span>
              </span>
              <p className="text-muted-foreground text-[11px]">Upload bank statement &rarr; Run AI Reconcile &rarr; Exact match &rarr; Marked Paid.</p>
            </div>

            <div className="p-4 rounded-xl border bg-card space-y-2">
              <span className="font-bold text-foreground text-xs flex items-center gap-1.5">
                <Percent className="h-4 w-4 text-purple-600" />
                <span>Workflow 3: Partial Payment Installment</span>
              </span>
              <p className="text-muted-foreground text-[11px]">Partial deposit &rarr; Exception Review &rarr; Accept Partial &rarr; Remaining balance active.</p>
            </div>

            <div className="p-4 rounded-xl border bg-card space-y-2">
              <span className="font-bold text-foreground text-xs flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <span>Workflow 4: Discrepancy Resolution</span>
              </span>
              <p className="text-muted-foreground text-[11px]">Wire fee detected &rarr; Exception Review &rarr; Click Review &rarr; Approve &amp; Mark Paid.</p>
            </div>
          </div>
        </section>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 14. TROUBLESHOOTING "WHAT SHOULD I DO?" GUIDES                */}
      {/* ------------------------------------------------------------- */}
      {(activeSection === 'troubleshooting' || (hasSearch && 'troubleshooting what should i do error fix wrong'.includes(lowerQuery))) && (
        <section id="troubleshooting" className="space-y-6">
          <div className="border-b pb-4">
            <Badge variant="outline" className="text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800 text-[10px] mb-1">
              HELP &amp; TROUBLESHOOTING
            </Badge>
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              "What Should I Do?" Solutions
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              Practical solutions for common questions and everyday reconciliation scenarios.
            </p>
          </div>

          <div className="space-y-3">
            {[
              {
                q: 'What should I do if my invoice is not reconciled?',
                a: 'Check if the matching bank deposit has been imported in Bank Ledger. If it has cleared, verify that the deposit amount equals the invoice amount (or pre-tax subtotal if tax was applied). Then click Run AI Reconcile.',
              },
              {
                q: 'What should I do if an invoice shows Partial Payment?',
                a: 'Navigate to Partial Matching (/partial-matching). Click Accept Partial Match to credit the money received. SynaptiFi will update the unpaid balance and automatically set a payment reminder for the remaining amount.',
              },
              {
                q: 'What should I do if the payment amount is higher than the invoice?',
                a: 'Open Exception Review. SynaptiFi flags overpayments to protect your accounts. You can approve the invoice for its billed amount and issue a credit note or refund for the surplus.',
              },
              {
                q: 'What should I do if the AI matched the wrong transaction?',
                a: 'In Exception Review or Duplicate Review, click Reject Candidate. The bank transaction is immediately unlinked and returned to your available bank ledger pool.',
              },
              {
                q: 'What should I do if I reject a partial match?',
                a: 'Nothing to worry about! Rejecting a suggested partial match does NOT cancel or delete your invoice. The invoice remains active in Exception Review so you can pair it with the correct deposit later.',
              },
              {
                q: 'What should I do if my invoice contains tax?',
                a: 'No manual work is needed. SynaptiFi automatically uses the pre-tax Subtotal for bank reconciliation so you do not receive a false underpayment error. The gross total remains saved in your tax records.',
              },
              {
                q: 'What should I do if a duplicate invoice is detected?',
                a: 'Open Duplicate Review (/duplicates). Compare the two records side-by-side. Click Auto-Resolve to preserve the verified original and dismiss the duplicate copy.',
              },
              {
                q: 'What should I do if a bank transaction is unmatched?',
                a: 'Check the transaction memo in Bank Ledger. If a vendor bill has not been uploaded yet, upload it in Invoices. Then re-run AI Reconcile.',
              },
              {
                q: 'What should I do if invoice extraction is incorrect?',
                a: 'If a blurry or handwritten invoice missed a digit, click the Edit icon next to the bill on the Invoices page to correct the vendor name, amount, or due date manually.',
              },
            ].map((faq, idx) => {
              const isOpen = openFaqIndex === idx

              return (
                <Card key={faq.q} className="border-border shadow-xs overflow-hidden">
                  <button
                    onClick={() => toggleFaq(idx)}
                    className="w-full p-4 text-left flex items-center justify-between gap-3 text-xs font-semibold text-foreground hover:bg-muted/40 transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <HelpCircle className="h-4 w-4 text-indigo-600 shrink-0" />
                      <span>{faq.q}</span>
                    </span>
                    {isOpen ? <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0" /> : <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />}
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-4 pt-1 text-xs text-muted-foreground leading-relaxed border-t bg-muted/20">
                      {faq.a}
                    </div>
                  )}
                </Card>
              )
            })}
          </div>
        </section>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 15. GLOSSARY                                                  */}
      {/* ------------------------------------------------------------- */}
      {(activeSection === 'glossary' || (hasSearch && 'glossary terms definitions meaning'.includes(lowerQuery))) && (
        <section id="glossary" className="space-y-6">
          <div className="border-b pb-4">
            <Badge variant="outline" className="text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800 text-[10px] mb-1">
              FINANCIAL GLOSSARY
            </Badge>
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              Plain-Language Financial Glossary
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              Simple 1–2 sentence definitions of key accounting and reconciliation concepts.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {GLOSSARY_TERMS.map((g) => (
              <div key={g.term} className="p-3.5 rounded-xl border bg-card space-y-1">
                <span className="font-bold text-foreground text-xs">{g.term}</span>
                <p className="text-muted-foreground text-[11px] leading-relaxed">{g.definition}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Embedded Support Contact Card */}
      <SupportContactCard />
    </div>
  )
}
