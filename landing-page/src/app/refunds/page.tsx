'use client'

import React from 'react'
import Link from 'next/link'
import {
  FileSpreadsheet,
  ArrowLeft,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  CreditCard,
  Clock,
  HelpCircle,
} from 'lucide-react'

export default function RefundsPage() {
  return (
    <div className="min-h-screen bg-slate-50/50 text-slate-900 selection:bg-indigo-600 selection:text-white">
      {/* Top Floating Glass Navigation */}
      <header className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-slate-200 py-3.5">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="h-9 w-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
              <FileSpreadsheet className="h-4 w-4" />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-base font-extrabold tracking-tight text-slate-900">
                SynaptiFi
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                Billing
              </span>
            </div>
          </Link>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-600 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Home</span>
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
        {/* Header */}
        <div className="space-y-3 border-b border-slate-200 pb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-mono">
            <RotateCcw className="h-3.5 w-3.5" />
            <span>TRANSPARENT BILLING &amp; CANCELLATION</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
            Refund &amp; Cancellation Policy
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 font-mono">
            Version 2.0 • Effective Date: 17 September 2026
          </p>
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 font-medium leading-relaxed">
            <strong>Core Policy Statement:</strong> SaaS subscriptions are non-refundable once the billing cycle starts. Customers retain full access to their plan quota and platform capabilities through the end of the active billing period.
          </div>
        </div>

        {/* Content */}
        <div className="space-y-8 text-xs sm:text-sm text-slate-700 leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              1. Subscription Cancellation
            </h2>
            <p>
              You may cancel your SynaptiFi subscription at any time directly through the application's Subscription page (<code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">/billing</code>) or via the Stripe Customer Portal for Business tier users.
            </p>
            <p>
              When you cancel, your subscription will not renew at the next billing date. You will continue to have full access to the Service, including remaining monthly invoice quotas and reconciliation engines, until the end of your prepaid period.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              2. 3-Day Free Trial Cancellation
            </h2>
            <p>
              SynaptiFi offers a 3-Day Free Trial with 50 complimentary invoices for autonomous reconciliation. You can test the platform without any charge. If you do not choose to upgrade to a paid subscription (Starter, Pro, Enterprise, or Business) before the trial concludes, your account simply transitions to a standby state with no unexpected charges or recurring billing initiated.
            </p>
          </section>

          <section className="space-y-3 p-5 rounded-2xl bg-slate-100/70 border border-slate-200">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-indigo-600" />
              3. Non-Refundability of Active Cycles
            </h2>
            <p>
              Due to the immediate provisioning of dedicated cloud compute, Fireworks AI optical vision OCR workers, LangGraph ReAct agents, and third-party database capacity upon subscription activation:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-xs text-slate-700 font-medium">
              <li>Fees paid for monthly or annual recurring SaaS plans are non-refundable once the billing cycle has started.</li>
              <li>Unused invoice quota at the end of a monthly cycle does not roll over or qualify for cash refunds.</li>
              <li>Downgrading your subscription tier will take effect at the conclusion of the active billing term.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              4. Payment Processor Handling (Razorpay &amp; Stripe)
            </h2>
            <p>
              All payments, renewals, and recurring mandates are processed securely via authorized third-party payment gateways:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-xs">
              <li><strong>Razorpay:</strong> Processes INR and international card payments in strict compliance with the Reserve Bank of India (RBI) e-mandate and recurring tokenization directives.</li>
              <li><strong>Stripe:</strong> Processes USD and global payments for SynaptiFi Business subscriptions ($300/mo) with automated Customer Portal access.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              5. Exceptional Circumstances &amp; Billing Inquiries
            </h2>
            <p>
              If you believe you were charged in error due to technical duplication or gateway latency, please submit an inquiry to our dedicated billing team within 7 days of the charge at <a href="mailto:billing@synaptifi.com" className="text-indigo-600 font-semibold underline">billing@synaptifi.com</a>. We investigate all duplicate transaction reports within 24–48 hours and issue prompt corrections where appropriate.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              6. Contact Us for Billing Support
            </h2>
            <div className="p-4 rounded-xl bg-slate-100 border border-slate-200 text-xs space-y-1 font-mono">
              <p><strong>Billing Desk:</strong> billing@synaptifi.com</p>
              <p><strong>General Support:</strong> support@synaptifi.com</p>
              <p><strong>Phone Support:</strong> +1 (800) 555-CFO1 / +91 (80) 4123-8900</p>
              <p><strong>Official Contact:</strong> <Link href="/contact" className="text-indigo-600 underline">https://synaptifi.com/contact</Link></p>
            </div>
          </section>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
        <div className="max-w-5xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p>© {new Date().getFullYear()} SynaptiFi Technologies Inc. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <Link href="/terms" className="hover:text-indigo-600">Terms &amp; Conditions</Link>
            <span>•</span>
            <Link href="/privacy" className="hover:text-indigo-600">Privacy Policy</Link>
            <span>•</span>
            <Link href="/contact" className="hover:text-indigo-600">Contact Us</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
