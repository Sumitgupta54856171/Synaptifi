import {
  Layers,
  Sliders,
  Split,
  ShieldCheck,
  Mail,
  Sparkles,
  DollarSign,
  Terminal,
} from 'lucide-react'

export interface Scenario {
  name: string
  invoice: { vendor: string; invoiceNo: string; amount: number; due: string }
  bank: { desc: string; amount: number; date: string }
  diff: number
  decision: string
}

export const DOCS_SCENARIOS: Record<'shortfall' | 'clean' | 'split' | 'duplicate', Scenario> = {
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

export const TOC_ITEMS = [
  { id: 'overview', label: '1. Animated Workflow', icon: Layers },
  { id: 'protocol', label: '2. 5-Layer Fee Protocol', icon: Sliders },
  { id: 'split', label: '3. Multi-Tranche Split Solver', icon: Split },
  { id: 'duplicate', label: '4. Anti-Duplicate Gate', icon: ShieldCheck },
  { id: 'vendor', label: '5. Autonomous Inquiries', icon: Mail },
  { id: 'search', label: '6. AI Search & Intelligence', icon: Sparkles },
  { id: 'billing', label: '7. Subscriptions & Quotas', icon: DollarSign },
  { id: 'api', label: '8. REST API Reference', icon: Terminal },
] as const
