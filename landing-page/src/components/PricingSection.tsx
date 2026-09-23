'use client'

import React, { useState } from 'react'
import {
  Check,
  Sparkles,
  ShieldCheck,
  Zap,
  ArrowRight,
  Lock,
  Clock,
  ExternalLink,
} from 'lucide-react'

interface PlanFeature {
  title: string
  included: boolean
  note?: string
}

interface Plan {
  id: string
  name: string
  tagline: string
  price: number
  priceInr: number
  invoicesLimit: string
  popular: boolean
  badge?: string
  features: PlanFeature[]
  ctaText: string
  ctaLink: string
}

export default function PricingSection() {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('monthly')

  const plans: Plan[] = [
    {
      id: 'starter',
      name: 'Starter',
      tagline: 'Ideal for small accounting departments & fast-growing startups',
      price: billingCycle === 'monthly' ? 15 : 12,
      priceInr: billingCycle === 'monthly' ? 1250 : 1000,
      invoicesLimit: '100 invoices / mo',
      popular: false,
      features: [
        { title: 'Core Autonomous AI Reconciliation', included: true },
        { title: 'Payment Due & Invoice Reminders', included: true },
        { title: 'Automated Vendor Email Notifications', included: true },
        { title: 'Standard CSV & PDF File Uploads', included: true },
        { title: 'AI Duplicate Match Detection', included: false, note: 'Pro feature' },
        { title: 'AI Split Payment Matching', included: false, note: 'Pro feature' },
        { title: 'Multi-File CSV/PDF Consolidation', included: false, note: 'Pro feature' },
        { title: 'Continuous Automated Ingestion', included: false, note: 'Enterprise only' },
      ],
      ctaText: 'Subscribe to Starter ($15)',
      ctaLink: 'http://localhost:5173/billing',
    },
    {
      id: 'pro',
      name: 'Pro',
      tagline: 'Full AI financial suite with multi-agent intelligence & duplicate audit',
      price: billingCycle === 'monthly' ? 49 : 39,
      priceInr: billingCycle === 'monthly' ? 4100 : 3250,
      invoicesLimit: '500 invoices / mo',
      popular: true,
      features: [
        { title: 'Full AI Autonomous Reconciliation Engine', included: true },
        { title: 'Multi-Agent Duplicate Match Detection', included: true },
        { title: 'AI Multi-Invoice Split & File Merging', included: true },
        { title: '5-Layer Shortfall & Banking Fee Protocol', included: true },
        { title: 'Automated 48h Alert Center & Gmail SMTP', included: true },
        { title: 'High-Concurrency Fireworks AI Vision OCR', included: true },
        { title: 'Export Clean Invoices in 1-Click', included: true },
        { title: 'Continuous Automated Ingestion', included: false, note: 'Enterprise only' },
      ],
      ctaText: 'Get Started with Pro ($49)',
      ctaLink: 'http://localhost:5173/billing',
    },
    {
      id: 'enterprise',
      name: 'Enterprise',
      tagline: 'High-volume autonomous ingestion for scaled CFO offices & audit firms',
      price: billingCycle === 'monthly' ? 199 : 159,
      priceInr: billingCycle === 'monthly' ? 16500 : 13200,
      invoicesLimit: '5,000 invoices / mo',
      popular: false,
      features: [
        { title: 'Everything in Pro with 5,000 Invoices/mo', included: true },
        { title: 'Continuous Automated Bulk Ingestion', included: true },
        { title: 'Custom AI Shortfall & Fee Rules Engine', included: true },
        { title: 'Multi-Tenant Isolation & Role Policies', included: true },
        { title: 'Full SOC-2 Compliant Audit Trail & History', included: true },
        { title: 'Dedicated Account Manager & SLA Support', included: true },
        { title: 'Direct ERP Sync (NetSuite, QuickBooks, SAP)', included: true },
        { title: 'Custom LLM Prompts & Fine-Tuned Models', included: true },
      ],
      ctaText: 'Subscribe to Enterprise ($199)',
      ctaLink: 'http://localhost:5173/billing',
    },
    {
      id: 'business',
      name: 'Business',
      tagline: 'Multi-Company + Team + RBAC architecture for autonomous corporate finance',
      price: billingCycle === 'monthly' ? 300 : 240,
      priceInr: billingCycle === 'monthly' ? 25000 : 20000,
      invoicesLimit: '3,000 invoices / mo',
      popular: false,
      badge: 'Stripe Billing',
      features: [
        { title: 'Up to 10 Legal Entities (Multi-Company)', included: true },
        { title: 'Up to 20 Collaborative Team Seats', included: true },
        { title: '6 System Roles + Custom RBAC Roles', included: true },
        { title: '3,000 AI Reconciliations & Bank Rows/mo', included: true },
        { title: '500 Find Invoice AI Searches & 10,000 Emails', included: true },
        { title: 'Append-Only Security Audit Trail (SOC2)', included: true },
        { title: 'Developer API Keys & Outbound Webhooks', included: true },
        { title: 'Stripe Recurring Billing & Customer Portal', included: true },
      ],
      ctaText: 'Subscribe to Business ($300)',
      ctaLink: 'http://localhost:5173/billing',
    },
  ]

  return (
    <section id="pricing" className="py-24 relative overflow-hidden bg-white border-b border-slate-200">
      {/* Background subtle ambient lighting */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[500px] bg-indigo-50/60 rounded-full blur-[120px] pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 space-y-16">
        
        {/* Header Title */}
        <div className="text-center space-y-4 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-mono shadow-xs">
            <Zap className="h-3.5 w-3.5 text-indigo-600" />
            <span>TRANSPARENT RAZORPAY SUBSCRIPTION PRICING</span>
          </div>

          <h2 className="text-3xl sm:text-5xl font-black text-slate-900 tracking-tight">
            Plans Designed to Scale With Your{' '}
            <span className="bg-gradient-to-r from-indigo-600 via-purple-600 to-emerald-600 bg-clip-text text-transparent">
              Treasury
            </span>
          </h2>

          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            Eliminate human reconciliation backlog with guaranteed invoice throughput, straight-through matching, and zero hidden fees.
          </p>

          {/* Billing Cycle Switcher */}
          <div className="pt-2 flex items-center justify-center gap-3">
            <span className={`text-xs font-semibold ${billingCycle === 'monthly' ? 'text-slate-900' : 'text-slate-500'}`}>
              Monthly Billing
            </span>
            <button
              onClick={() => setBillingCycle(billingCycle === 'monthly' ? 'annual' : 'monthly')}
              className="w-12 h-6 rounded-full bg-slate-200 p-1 flex items-center transition-colors relative border border-slate-300"
              aria-label="Toggle Billing Cycle"
            >
              <div
                className={`w-4 h-4 rounded-full bg-indigo-600 transition-transform ${
                  billingCycle === 'annual' ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
            <div className="flex items-center gap-1.5">
              <span className={`text-xs font-semibold ${billingCycle === 'annual' ? 'text-slate-900' : 'text-slate-500'}`}>
                Annual (Save 20%)
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                2 MONTHS FREE
              </span>
            </div>
          </div>
        </div>

        {/* 3-Day Free Trial Callout Banner */}
        <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-indigo-50/90 via-purple-50/50 to-white border border-indigo-200 shadow-sm relative overflow-hidden">
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 relative z-10">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 text-[11px] font-mono font-bold">
                  TEST-DRIVE THE ENGINE
                </span>
                <span className="text-xs font-mono text-slate-500">NO CREDIT CARD REQUIRED</span>
              </div>

              <h3 className="text-xl sm:text-2xl font-black text-slate-900">
                3-Day Free Trial — 50 Invoices Free AI Reconciliation
              </h3>

              <p className="text-xs sm:text-sm text-slate-600 max-w-3xl leading-relaxed">
                Try SynaptiFi risk-free for 3 days with up to 50 free invoices processed through our LangGraph ReAct agent.
                <br className="hidden sm:inline" />
                <span className="text-slate-500 text-xs mt-1 block">
                  *Note: Advanced modules (Duplicate Match Review, Multi-File Merging, 48h Alert Center, and Automated Email Service) are unlocked upon subscribing to Pro or Enterprise.
                </span>
              </p>
            </div>

            <a
              href="http://localhost:5173/billing"
              target="_blank"
              rel="noreferrer"
              className="px-6 py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs sm:text-sm transition-all shadow-md shadow-indigo-600/20 hover:scale-105 active:scale-95 shrink-0 flex items-center gap-2"
            >
              <span>Activate 3-Day Trial</span>
              <ArrowRight className="h-4 w-4" />
            </a>
          </div>
        </div>

        {/* 4 Subscription Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className={`rounded-3xl border p-8 flex flex-col justify-between transition-all relative ${
                plan.popular
                  ? 'bg-white border-2 border-indigo-600 shadow-xl shadow-indigo-600/10 ring-2 ring-indigo-600/20'
                  : 'bg-white border-slate-200 shadow-xs hover:border-slate-300 hover:shadow-md'
              }`}
            >
              {plan.popular && (
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-gradient-to-r from-indigo-600 to-purple-600 text-white text-[10px] font-mono font-black uppercase tracking-widest shadow-md shadow-indigo-600/30">
                  RECOMMENDED FOR TEAMS
                </div>
              )}

              <div className="space-y-6">
                <div>
                  <h3 className="text-xl font-bold text-slate-900 tracking-tight">{plan.name}</h3>
                  <p className="text-xs text-slate-500 mt-1 min-h-[32px] leading-relaxed">{plan.tagline}</p>
                </div>

                <div className="flex items-baseline gap-2">
                  <span className="text-4xl sm:text-5xl font-black text-slate-900">${plan.price}</span>
                  <div className="flex flex-col">
                    <span className="text-xs text-slate-500">/ month</span>
                    <span className="text-[10px] text-slate-400 font-mono">₹{plan.priceInr.toLocaleString()} INR</span>
                  </div>
                </div>

                {/* Quota Indicator */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                  <span className="text-slate-600 font-medium">Monthly Processing Quota:</span>
                  <span className="font-mono font-bold text-indigo-700">{plan.invoicesLimit}</span>
                </div>

                {/* Feature List */}
                <ul className="space-y-3 pt-2 text-xs">
                  {plan.features.map((feat, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      {feat.included ? (
                        <div className="p-0.5 rounded-full bg-emerald-50 text-emerald-600 shrink-0 mt-0.5 border border-emerald-200">
                          <Check className="h-3 w-3" />
                        </div>
                      ) : (
                        <div className="p-0.5 rounded-full bg-slate-100 text-slate-400 shrink-0 mt-0.5">
                          <Lock className="h-3 w-3" />
                        </div>
                      )}
                      <span className={feat.included ? 'text-slate-800' : 'text-slate-400'}>
                        {feat.title}
                        {feat.note && (
                          <span className="text-[10px] text-slate-400 ml-1.5 font-mono">({feat.note})</span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-8">
                <a
                  href={plan.ctaLink}
                  target="_blank"
                  rel="noreferrer"
                  className={`w-full py-3.5 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 ${
                    plan.popular
                      ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-600/25 active:scale-95'
                      : 'bg-slate-900 hover:bg-slate-800 text-white shadow-xs active:scale-95'
                  }`}
                >
                  <span>{plan.ctaText}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          ))}
        </div>

        {/* Security & Razorpay Compliance Footer */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-center gap-6 text-center text-xs text-slate-500 border-t border-slate-100">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>Official Razorpay Subscriptions SDK</span>
          </div>
          <div className="hidden sm:inline">•</div>
          <div>HMAC-SHA256 Secure Webhooks</div>
          <div className="hidden sm:inline">•</div>
          <div>100% Data Tenancy Isolation</div>
          <div className="hidden sm:inline">•</div>
          <div>Instant Plan Upgrades & Automatic Quota Rollover</div>
        </div>

      </div>
    </section>
  )
}
