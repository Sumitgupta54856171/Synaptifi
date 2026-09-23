'use client'

import React from 'react'
import Link from 'next/link'
import {
  FileSpreadsheet,
  ArrowLeft,
  ShieldCheck,
  CreditCard,
  AlertTriangle,
  Lock,
  ExternalLink,
} from 'lucide-react'

export default function TermsPage() {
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
                Legal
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
        {/* Header Title */}
        <div className="space-y-3 border-b border-slate-200 pb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-mono">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>SYNAPTIFI GLOBAL TERMS OF SERVICE</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
            Terms &amp; Conditions
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 font-mono">
            Version 2.0 • Effective Date: 17 September 2026
          </p>
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-900 dark:text-amber-800 leading-relaxed">
            <strong>Notice:</strong> This document governs your access to and use of SynaptiFi SaaS platforms, APIs, reconciliation engines, and autonomous finance tools. Mandatory rights under applicable consumer or commercial law prevail over conflicting provisions.
          </div>
        </div>

        {/* Document Content */}
        <div className="space-y-8 text-xs sm:text-sm text-slate-700 leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              1. Agreement and Scope
            </h2>
            <p>
              These Terms govern use of SynaptiFi, including its website, application, APIs, integrations, AI features, financial automation, documentation, and related services. By creating an account, accessing the Service, or purchasing a subscription, you agree to these Terms. If you act for an organization, you confirm authority to bind it.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              2. Service Description
            </h2>
            <p>
              SynaptiFi provides software for invoice/document processing, bank-transaction workflows, reconciliation, duplicate detection, exception handling, alerts, reporting, AI-assisted search, AI CFO features, approval workflows, and related financial operations. Features and usage limits depend on the selected plan.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              3. Eligibility and Account
            </h2>
            <p>
              You must provide accurate information and maintain account security. You are responsible for activity under your account, except where caused by SynaptiFi's breach or unauthorized access that you could not reasonably prevent. You must promptly report suspected compromise.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              4. Customer Data and License
            </h2>
            <p>
              You retain ownership of Customer Data. You grant SynaptiFi a limited, non-exclusive license to host, reproduce, transmit, process, analyze, and display Customer Data only as necessary to provide, secure, maintain, support, and improve the Service, comply with law, prevent abuse, and perform the services you request. This license ends when no longer reasonably necessary, subject to backups and legal retention.
            </p>
          </section>

          {/* Section 5 with Financial Liability Disclaimer */}
          <section className="space-y-3 p-5 rounded-2xl bg-indigo-50/50 border border-indigo-100">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-indigo-600" />
              5. Financial Data; No Professional Advice &amp; Liability Disclaimer
            </h2>
            <p>
              SynaptiFi is software, not a bank, accounting firm, audit firm, tax adviser, investment adviser, lawyer, or financial institution. You are responsible for verifying extracted data, reconciliation results, AI outputs, payment status, tax treatment, accounting records, and business decisions. AI and automated matching can be wrong. Human review should be used where your controls require it.
            </p>
            <p className="p-3 bg-white rounded-xl border border-indigo-200 text-xs font-medium text-slate-800">
              <strong>Autonomous Reconciliation &amp; Fee Protocol Disclaimer:</strong> SynaptiFi's '5-Layer Fee Protocol' and autonomous reconciliation features are tools to assist your workflow. If an AI miscalculates a gateway fee or misallocates a split payment, the Customer is solely responsible for identifying and rectifying the ledger entry. SynaptiFi assumes no liability for accounting errors, tax misfilings, or financial penalties resulting from automated matches.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              6. Automated Reconciliation
            </h2>
            <p>
              SynaptiFi may use transaction identity, references, vendor information, dates, amounts, currency, rules, and AI/ML signals to identify matches. Depending on configuration, strong matches may be automated while ambiguous or higher-risk matches may require approval. You remain responsible for accounting controls, approvals, and final records.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              7. Plans, Usage and Fair Use
            </h2>
            <p>
              Prices, billing frequency, included limits, and features are shown at checkout. Limits may apply to invoices, AI reconciliations, bank transactions, email automation, searches, API calls, storage, or other resources. You may not circumvent limits or use multiple accounts to evade them. We may apply reasonable technical controls against abuse, fraud, or excessive usage.
            </p>
          </section>

          {/* Section 8 with Payment Gateway Clause */}
          <section className="space-y-3 p-5 rounded-2xl bg-emerald-50/50 border border-emerald-100">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-emerald-600" />
              8. Fees, Renewal and Taxes (Payment Processor Specific Clause)
            </h2>
            <p>
              You authorize the applicable payment provider to charge the selected subscription price and applicable taxes. Recurring subscriptions renew according to the checkout disclosure until cancelled. You are responsible for maintaining a valid payment method. Taxes and legally required charges may apply.
            </p>
            <p className="p-3 bg-white rounded-xl border border-emerald-200 text-xs font-medium text-slate-800">
              <strong>Third-Party Payment Processors:</strong> We use third-party payment processors (e.g., Razorpay, Stripe) to bill you through a payment account linked to your account on the Services. The processing of payments will be subject to the terms, conditions, and privacy policies of the Payment Processor in addition to this Agreement.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              9. Refunds and Cancellation
            </h2>
            <p>
              Payments are generally non-refundable after activation or use except where required by applicable law or expressly approved by SynaptiFi. This does not remove mandatory statutory cancellation or refund rights. Cancellation normally prevents future renewal; it does not automatically refund prior charges. Our separate <Link href="/refunds" className="text-indigo-600 font-semibold underline hover:text-indigo-700">Refund, Cancellation &amp; Billing Policy</Link> forms part of these Terms.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              10. Third-Party Services
            </h2>
            <p>
              Integrations may include payment processors, cloud providers, AI providers, banking/data providers, email services, and accounting platforms. Their terms and privacy policies apply to their services. SynaptiFi is not responsible for independent third-party outages, policy changes, or acts outside our control.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              11. Security
            </h2>
            <p>
              We use reasonable technical and organizational safeguards appropriate to the Service. No online system is guaranteed completely secure. You must protect credentials, API keys, connected-account permissions, and devices.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              12. Acceptable Use
            </h2>
            <p>
              You must not use the Service unlawfully; upload data without authorization; interfere with security or availability; introduce malware; attempt unauthorized access; bypass usage limits; reverse engineer except where non-waivable law permits; impersonate others; infringe rights; or use the Service to facilitate fraud or financial crime.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              13. Intellectual Property
            </h2>
            <p>
              SynaptiFi and its software, interface, branding, documentation, workflows, and technology remain owned by SynaptiFi or its licensors. You receive a limited right to use the Service during your subscription. No ownership is transferred. Feedback may be used without restriction unless otherwise agreed.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              14. Confidentiality
            </h2>
            <p>
              Each party will use reasonable care to protect the other's non-public information and use it only for the relationship, subject to disclosures required by law, legal process, security, or professional advisers under confidentiality obligations.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              15. Availability and Changes
            </h2>
            <p>
              We do not guarantee uninterrupted or error-free availability. Maintenance, upgrades, infrastructure failures, security events, third-party outages, and force-majeure events may affect availability. We may modify or discontinue features; for material changes to paid functionality, we will provide notice where reasonably practicable.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              16. Suspension and Termination
            </h2>
            <p>
              We may suspend or terminate access for material breach, fraud, abuse, security risk, unlawful use, or non-payment, subject to applicable law. You may cancel according to the billing controls. Upon termination, access ends subject to any applicable export or retention period.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              17. Warranties
            </h2>
            <p>
              To the maximum extent permitted by law, the Service is provided on an 'as available' and 'as is' basis. We do not warrant that results will always be accurate, complete, uninterrupted, secure, or suitable for a particular accounting, tax, legal, or business purpose. Mandatory statutory warranties are not excluded.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              18. Limitation of Liability
            </h2>
            <p>
              To the maximum extent permitted by applicable law, neither party is liable for indirect, incidental, special, consequential, exemplary, or punitive loss, or loss of profits, revenue, goodwill, or opportunities. Subject to non-waivable law, SynaptiFi's aggregate liability for claims arising from the Service is limited to the fees paid or payable by you for the Service during the 12 months before the event giving rise to the claim. Nothing limits liability that cannot legally be limited.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              19. Indemnity
            </h2>
            <p>
              To the extent permitted by law, you will defend and indemnify SynaptiFi against third-party claims arising from your unlawful use, violation of these Terms, infringement caused by Customer Data, or lack of authorization to process submitted data. This does not transfer liability that cannot legally be transferred.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              20. Privacy and Data Processing
            </h2>
            <p>
              Our <Link href="/privacy" className="text-indigo-600 font-semibold underline hover:text-indigo-700">Privacy Policy</Link> explains personal-data processing. Where you provide personal data to SynaptiFi on behalf of an organization, you may be a controller/business and SynaptiFi may act as a processor/service provider for those processing activities. Where required by law or contract, the parties will enter a Data Processing Addendum (DPA).
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              21. International Customers
            </h2>
            <p>
              The Service may be operated using infrastructure in multiple countries. International transfers will be handled using mechanisms required by applicable law. For EU/EEA transfers, appropriate safeguards such as applicable Standard Contractual Clauses may be used where required.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              22. Governing Law; Mandatory Rights
            </h2>
            <p>
              These Terms are intended to operate globally, but mandatory laws of the customer's jurisdiction may override a conflicting provision. Nothing in these Terms prevents a consumer or business from exercising rights that cannot legally be waived.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              23. Changes
            </h2>
            <p>
              We may update these Terms. Material changes will be communicated where required. Continued use after the effective date constitutes acceptance to the extent permitted by law.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              24. Legal Contact
            </h2>
            <div className="p-4 rounded-xl bg-slate-100 border border-slate-200 text-xs space-y-1 font-mono">
              <p><strong>Legal Entity:</strong> SynaptiFi Technologies Inc. / SynaptiFi Private Limited</p>
              <p><strong>Website:</strong> https://synaptifi.com</p>
              <p><strong>Support &amp; Legal:</strong> legal@synaptifi.com • support@synaptifi.com</p>
              <p><strong>Contact Page:</strong> <Link href="/contact" className="text-indigo-600 underline">https://synaptifi.com/contact</Link></p>
            </div>
          </section>

          {/* Launch Checklist */}
          <section className="space-y-3 pt-4 border-t border-slate-200">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              Launch &amp; Compliance Checklist
            </h2>
            <ul className="space-y-1.5 list-disc pl-5 text-xs text-slate-600">
              <li>Publish Privacy Policy, Refund/Cancellation/Billing Policy, and Terms at stable URLs.</li>
              <li>Make price, billing frequency, renewal, cancellation, taxes, and major usage limits clear before payment.</li>
              <li>Use a DPA for qualifying B2B customers where required.</li>
              <li>Maintain a subprocessor list and security documentation for enterprise customers.</li>
              <li>Complete legal review for India, EU/EEA/UK, US states, and other target markets before actively marketing there.</li>
              <li><strong>Contact Us Page:</strong> Dedicated Contact Us page on website with company legal address, email, and phone number (mandatory for Razorpay merchant verification and regulatory compliance).</li>
              <li><strong>Refund &amp; Cancellation Policy:</strong> Publish a dedicated Refund &amp; Cancellation Policy webpage (e.g., synaptifi.com/refunds) explicitly stating that SaaS subscriptions are non-refundable once the billing cycle starts.</li>
            </ul>
          </section>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
        <div className="max-w-5xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p>© {new Date().getFullYear()} SynaptiFi Technologies Inc. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <Link href="/privacy" className="hover:text-indigo-600">Privacy Policy</Link>
            <span>•</span>
            <Link href="/refunds" className="hover:text-indigo-600">Refund Policy</Link>
            <span>•</span>
            <Link href="/contact" className="hover:text-indigo-600">Contact Us</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
