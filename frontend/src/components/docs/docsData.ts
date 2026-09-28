import {
  LayoutDashboard,
  FileText,
  Receipt,
  Landmark,
  Bot,
  AlertTriangle,
  Percent,
  ShieldAlert,
  Search,
  Bell,
  Users,
  CreditCard,
  GitBranch,
  HelpCircle,
  BookMarked,
} from 'lucide-react'

export interface HelpCategory {
  id: string
  label: string
  icon: any
  badge?: string
  badgeVariant?: 'default' | 'outline' | 'secondary'
  description: string
  group: 'START' | 'CORE' | 'AI & RECON' | 'GOVERNANCE' | 'GUIDES'
}

export const HELP_CATEGORIES: HelpCategory[] = [
  {
    id: 'getting-started',
    label: '1. Getting Started & Dashboard',
    icon: LayoutDashboard,
    badge: 'Guide',
    badgeVariant: 'default',
    description: 'What SynaptiFi does, how to set up your account in 8 steps, and understanding your dashboard.',
    group: 'START',
  },
  {
    id: 'invoices',
    label: '2. Invoices & Ingestion',
    icon: FileText,
    description: 'Uploading single & bulk bills, understanding extraction, General vs Payment Terms, and invoice statuses.',
    group: 'CORE',
  },
  {
    id: 'tax',
    label: '3. Tax & Net Subtotal Matching',
    icon: Receipt,
    badge: 'Essential',
    badgeVariant: 'secondary',
    description: 'How SynaptiFi detects GST/VAT, why reconciliation matches the pre-tax subtotal, and preserving gross totals.',
    group: 'CORE',
  },
  {
    id: 'bank-ledger',
    label: '4. Bank Transactions & Ledger',
    icon: Landmark,
    description: 'Importing bank statement CSVs/PDFs, transaction memos, reference numbers, and ledger statuses.',
    group: 'CORE',
  },
  {
    id: 'reconciliation',
    label: '5. AI Reconciliation Engine',
    icon: Bot,
    badge: 'Core AI',
    badgeVariant: 'default',
    description: 'How automated matching works, running a reconciliation run, batch limits vs monthly quotas, and wire fees.',
    group: 'AI & RECON',
  },
  {
    id: 'exceptions',
    label: '6. Exception Review & Disputes',
    icon: AlertTriangle,
    badge: 'Review',
    badgeVariant: 'outline',
    description: 'Reviewing flagged differences, Approve & Mark Paid, Reject, and automated vendor inquiry emails.',
    group: 'AI & RECON',
  },
  {
    id: 'splits-partials',
    label: '7. Split & Partial Payments',
    icon: Percent,
    description: 'Matching multi-deposit split payments ($80 + $120 = $200) and tracking partial installments with active balances.',
    group: 'AI & RECON',
  },
  {
    id: 'duplicates',
    label: '8. Duplicate Review & Auditor',
    icon: ShieldAlert,
    description: 'Detecting accidental double-bills, duplicate bank allocations, and 1-click auto-resolution.',
    group: 'AI & RECON',
  },
  {
    id: 'search-cfo',
    label: '9. Search, Find AI & AI CFO',
    icon: Search,
    description: 'Natural-language queries in English/Hindi/Hinglish, Direct vs Related records, and 13-week cash forecasts.',
    group: 'AI & RECON',
  },
  {
    id: 'alerts-reminders',
    label: '10. Alerts & Payment Reminders',
    icon: Bell,
    description: '48-hour exception SLA timers, vendor due date reminders, and automated reminder emails.',
    group: 'GOVERNANCE',
  },
  {
    id: 'team-companies',
    label: '11. Team, Roles & Companies',
    icon: Users,
    description: 'Inviting colleagues, the 6 built-in roles permissions table, and managing multiple legal entities.',
    group: 'GOVERNANCE',
  },
  {
    id: 'billing',
    label: '12. Subscription Plans & Quotas',
    icon: CreditCard,
    badge: 'Tiers',
    badgeVariant: 'outline',
    description: 'Starter, Pro, Business, and Enterprise plan limits, monthly invoice meters, and Stripe/Razorpay billing.',
    group: 'GOVERNANCE',
  },
  {
    id: 'workflows',
    label: '13. Visual Common Workflows',
    icon: GitBranch,
    description: 'Step-by-step visual roadmaps for new bills, exact reconciliation, partial payments, and exceptions.',
    group: 'GUIDES',
  },
  {
    id: 'troubleshooting',
    label: '14. "What Should I Do?" Guides',
    icon: HelpCircle,
    badge: 'Help',
    badgeVariant: 'secondary',
    description: 'Interactive troubleshooting solutions for unmatched bills, overpayments, tax questions, and extraction fixes.',
    group: 'GUIDES',
  },
  {
    id: 'glossary',
    label: '15. Financial Glossary',
    icon: BookMarked,
    description: 'Plain-language 1-2 sentence definitions for invoices, bank ledger, reconciliation, batches, and quotas.',
    group: 'GUIDES',
  },
]

export interface Scenario {
  name: string
  invoice: { vendor: string; invoiceNo: string; amount: number; due: string }
  bank: { desc: string; amount: number; date: string }
  diff: number
  decision: string
  explanation: string
}

export const DOCS_SCENARIOS: Record<'shortfall' | 'clean' | 'split' | 'duplicate', Scenario> = {
  clean: {
    name: '1:1 Direct Settlement',
    invoice: { vendor: 'Datadog Inc', invoiceNo: 'INV-8832', amount: 3200.0, due: '2026-10-15' },
    bank: { desc: 'WIRE / DATADOG RECON', amount: 3200.0, date: '2026-10-12' },
    diff: 0,
    decision: 'AUTO_SETTLE_PAID',
    explanation: 'Amount and vendor match perfectly. Invoice is immediately marked as Paid with zero manual intervention.',
  },
  shortfall: {
    name: 'Wire Fee Shortfall (Stripe -$150)',
    invoice: { vendor: 'Stripe SaaS Checkout', invoiceNo: 'INV-4091', amount: 6550.0, due: '2026-10-18' },
    bank: { desc: 'STRIPE PAYOUT BATCH 490', amount: 6400.0, date: '2026-10-17' },
    diff: 150,
    decision: 'FLAG_HUMAN_REVIEW_DOLLAR_LIMIT_EXCEEDED',
    explanation: 'The $150 difference exceeds the $100 auto-absorb ceiling. SynaptiFi stages it in Exception Review for your 1-click confirmation.',
  },
  split: {
    name: 'Multi-Deposit Split Payment',
    invoice: { vendor: 'NVIDIA Hardware AP', invoiceNo: 'INV-NV-904', amount: 15000.0, due: '2026-11-01' },
    bank: { desc: 'WIRE 1 ($9,000) + WIRE 2 ($6,000)', amount: 15000.0, date: '2026-10-20' },
    diff: 0,
    decision: 'REQUIRE_HUMAN_SPLIT_SIGN_OFF',
    explanation: 'Two bank deposits ($9,000 + $6,000) combine to equal $15,000. SynaptiFi bundles them in Split Matching for your verification.',
  },
  duplicate: {
    name: 'Anti-Duplicate Collision Shield',
    invoice: { vendor: 'Oracle Cloud ERP', invoiceNo: 'INV-ORA-11', amount: 8900.0, due: '2026-10-25' },
    bank: { desc: 'WIRE REF #9012 (Already matched to Inv #32)', amount: 8900.0, date: '2026-10-21' },
    diff: 0,
    decision: 'BLOCK_DUPLICATE_REJECT_MATCH',
    explanation: 'The bank transaction was already matched to another invoice. SynaptiFi locks it to prevent duplicate payments.',
  },
}

export const GLOSSARY_TERMS = [
  {
    term: 'Invoice',
    definition: 'A formal bill issued by a vendor requesting payment for goods or services delivered, containing an amount, due date, and vendor details.',
  },
  {
    term: 'Bank Transaction (Ledger)',
    definition: 'An official record of money received (credit) or sent (debit) on your company bank statement.',
  },
  {
    term: 'Reconciliation',
    definition: 'The accounting process of verifying that an invoice matches a real bank transaction and marking the debt as settled.',
  },
  {
    term: 'Matched (Reconciled)',
    definition: 'An invoice and bank deposit that have been paired and verified. Both are locked so funds cannot be double-counted.',
  },
  {
    term: 'Unmatched (Pending)',
    definition: 'An invoice waiting for a bank payment to arrive, or a bank deposit waiting for an invoice to be uploaded.',
  },
  {
    term: 'Subtotal (Net Amount)',
    definition: 'The price of goods or services before sales tax, VAT, or GST is added. When tax applies, SynaptiFi reconciles against the subtotal.',
  },
  {
    term: 'Tax Amount',
    definition: 'The sales tax, GST, or VAT portion of an invoice. Preserved in your tax records while the subtotal is reconciled.',
  },
  {
    term: 'Split Payment',
    definition: 'When a single vendor invoice is settled across two or more separate bank deposits (e.g. $80 deposit + $120 balance = $200).',
  },
  {
    term: 'Partial Payment',
    definition: 'When a bank deposit covers only a portion of an invoice. The received amount is credited and the remaining unpaid balance stays active.',
  },
  {
    term: 'Outstanding Balance',
    definition: 'The remaining dollar amount still owed on an invoice after partial payments have been deducted.',
  },
  {
    term: 'Exception',
    definition: 'An invoice held in human review because of a bank fee deduction, a partial payment, or an ambiguous memo that requires confirmation.',
  },
  {
    term: 'Duplicate',
    definition: 'An identical bill uploaded twice, or a bank deposit accidentally claimed by multiple invoices. Flagged for review to stop double-spending.',
  },
  {
    term: 'Reconciliation Batch Size',
    definition: 'The safety limit of invoices processed in a single run (default 100). If you have 1,000 invoices, running the agent processes 100 at a time.',
  },
  {
    term: 'Monthly Plan Allowance',
    definition: 'The total number of invoices your subscription tier entitles you to reconcile over your 30-day billing cycle (e.g. 500 for Pro).',
  },
]

export const TEAM_ROLES_TABLE = [
  {
    role: 'Owner',
    intendedFor: 'Founder / Head of Finance',
    canDo: 'Full access across all companies, billing, subscriptions, team invitations, custom roles, and financial data.',
    cannotDo: 'None (Unrestricted access)',
  },
  {
    role: 'Admin',
    intendedFor: 'Finance Director / Controller',
    canDo: 'Manage legal entities, invite team members, manage custom roles, and oversee all invoices and reconciliations.',
    cannotDo: 'Cannot modify subscription payment methods or delete the organization account.',
  },
  {
    role: 'Finance Manager',
    intendedFor: 'Treasury Lead / AP Lead',
    canDo: 'Upload invoices, import bank statements, run AI reconciliations, approve exceptions, manage alerts, and send emails.',
    cannotDo: 'Cannot invite new team members or modify company legal entity configurations.',
  },
  {
    role: 'Accountant',
    intendedFor: 'Staff Accountant / Bookkeeper',
    canDo: 'Upload invoices, import bank statements, view tax breakdowns, and run reconciliation scans.',
    cannotDo: 'Cannot approve exception disputes or modify user access.',
  },
  {
    role: 'Approver',
    intendedFor: 'Department Head / VP',
    canDo: 'Review and approve/reject reconciliation exceptions, split matches, and partial settlements. Read-only on ledgers.',
    cannotDo: 'Cannot upload or delete invoices or bank statements.',
  },
  {
    role: 'Viewer',
    intendedFor: 'External Auditor / Executive',
    canDo: 'Read-only visibility across invoices, bank ledgers, tax registers, and reconciliation reports.',
    cannotDo: 'Cannot make any changes, upload files, approve payments, or send emails.',
  },
]

export const PLANS_COMPARISON_TABLE = [
  {
    plan: '3-Day Free Trial',
    price: 'Free ($0)',
    invoices: '50 Total',
    companies: '1 Company',
    seats: '1 Seat',
    features: 'Core AI matching on 50 free invoices for 3 days.',
  },
  {
    plan: 'Starter',
    price: '$15 / mo (₹1,250)',
    invoices: '100 / month',
    companies: '1 Company',
    seats: '1 Seat',
    features: 'Core AI matching, payment due alerts, and automated vendor reminder emails.',
  },
  {
    plan: 'Pro (Most Popular)',
    price: '$49 / mo (₹4,100)',
    invoices: '500 / month',
    companies: '1 Company',
    seats: '1 Seat',
    features: 'Full AI suite: Split payments, duplicate review dashboard, and bulk PDF merging.',
  },
  {
    plan: 'Business',
    price: '$300 / mo (₹25,000)',
    invoices: '3,000 / month',
    companies: '10 Companies',
    seats: '20 Seats',
    features: 'Multi-company, custom roles matrix, SOC2 audit logs, 10k emails, and developer API.',
  },
  {
    plan: 'Enterprise',
    price: '$199 / mo (₹16,500)',
    invoices: '5,000 / month',
    companies: '1 Company',
    seats: '10 Seats',
    features: 'High volume processing, automated bulk ingestion, and 10 collaborative team seats.',
  },
]
