'use client'

import React from 'react'
import Link from 'next/link'
import {
  FileSpreadsheet,
  ArrowLeft,
  ShieldCheck,
  Lock,
  Server,
  Globe,
  Database,
  ExternalLink,
} from 'lucide-react'

export default function PrivacyPage() {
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
                Privacy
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
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-mono">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>SYNAPTIFI GLOBAL PRIVACY STANDARDS</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
            Global Privacy Policy
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 font-mono">
            Version 2.0 • Effective Date: 17 September 2026
          </p>
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-900 dark:text-emerald-800 leading-relaxed">
            <strong>Commitment:</strong> SynaptiFi provides enterprise-grade autonomous financial automation with strict tenant boundaries, zero-data model training policies, and multi-jurisdictional compliance across GDPR, CCPA/CPRA, and India's DPDP Act.
          </div>
        </div>

        {/* Document Content */}
        <div className="space-y-8 text-xs sm:text-sm text-slate-700 leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              1. Scope and Controller/Business Identity
            </h2>
            <p>
              This Policy explains how SynaptiFi collects and processes personal information through its website, application, APIs, support channels, and related services. The legal entity responsible for processing depends on the service and jurisdiction and is identified in the Contact section.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              2. Information We Collect
            </h2>
            <p>
              We may collect account/contact information; organization details; subscription and billing status; invoices, receipts, bank transactions, vendor information, payment references and reconciliation records submitted by customers; uploaded PDFs/CSVs/images; technical and security logs; support communications; and AI prompts/searches necessary to provide requested features.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              3. Sources
            </h2>
            <p>
              Information may come directly from you, your organization, connected financial/accounting services, payment providers, integrations, your device/browser, and service providers acting on our behalf.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              4. Purposes
            </h2>
            <p>
              We process information to provide and secure the Service; extract and reconcile financial records; detect duplicates and exceptions; operate AI CFO/search features; send requested alerts and emails; authenticate users; process billing; prevent fraud and abuse; provide support; improve reliability; comply with law; and enforce agreements.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              5. Legal Bases / Jurisdictional Grounds
            </h2>
            <p>
              Where a law requires a stated legal basis, processing may rely on performance of a contract, legitimate interests, consent, compliance with legal obligations, protection of rights, or another lawful basis recognized in the applicable jurisdiction. We will not rely on one basis where local law requires another.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              6. Customer Financial Data
            </h2>
            <p>
              Customer financial records are treated as confidential business data. We process them to provide requested functionality and for security, support, troubleshooting, legal compliance, and other purposes disclosed here or agreed by contract. Customers are responsible for having authority and a lawful basis to submit personal data of employees, vendors, customers, or other individuals.
            </p>
          </section>

          {/* Section 7 with Zero-Data Training Guarantee */}
          <section className="space-y-3 p-5 rounded-2xl bg-indigo-50/50 border border-indigo-100">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              <Server className="h-4 w-4 text-indigo-600" />
              7. AI Processing &amp; Zero-Data Training Guarantee
            </h2>
            <p>
              AI features may process submitted text, documents, transactions, prompts, and context to produce requested results. AI outputs may be inaccurate. SynaptiFi will not represent AI output as guaranteed financial, tax, legal, or investment advice. Where customer contracts or law impose restrictions on model training or reuse, processing will follow those restrictions.
            </p>
            <p className="p-3 bg-white rounded-xl border border-indigo-200 text-xs font-medium text-slate-800">
              <strong>Strict Zero-Data Retention for AI Models:</strong> SynaptiFi strictly adheres to a Zero-Data Retention policy for AI model training. Your uploaded invoices, bank statements, and prompts are processed in-memory for extraction and reconciliation purposes only. We do not use Customer Data to train, fine-tune, or improve foundational AI models without explicit opt-in consent.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              8. Service Providers and Subprocessors
            </h2>
            <p>
              We may use cloud hosting, storage, databases, email, payments, analytics, security, customer support, AI infrastructure, and other subprocessors. We require appropriate contractual and security measures where required.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              9. Disclosures
            </h2>
            <p>
              Information may be disclosed to service providers, integrations you authorize, professional advisers, regulators, courts, law enforcement where legally required, and parties involved in a merger, acquisition, financing, restructuring, or sale, subject to applicable law.
            </p>
          </section>

          {/* Section 10 with Razorpay / RBI Mandate */}
          <section className="space-y-3 p-5 rounded-2xl bg-emerald-50/50 border border-emerald-100">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              <Lock className="h-4 w-4 text-emerald-600" />
              10. Payments &amp; Reserve Bank of India (RBI) Mandate
            </h2>
            <p>
              Payment providers process payment information under their own policies. SynaptiFi may receive transaction identifiers, subscription status, payment status, amounts, refunds, and chargeback information. Full card data need not be stored by SynaptiFi where the payment provider handles it.
            </p>
            <p className="p-3 bg-white rounded-xl border border-emerald-200 text-xs font-medium text-slate-800">
              <strong>India Operations &amp; RBI Compliance:</strong> For customers in India, recurring subscription payments are processed in compliance with Reserve Bank of India (RBI) e-mandate guidelines. We do not store full credit card numbers or UPI PINs on our servers.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              11. Cookies and Analytics
            </h2>
            <p>
              We may use necessary cookies/local storage for authentication and security and optional analytics or similar technologies where permitted. Where consent is required, we will provide appropriate controls.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              12. Retention and Deletion
            </h2>
            <p>
              We retain information only as long as reasonably necessary for the purposes described, contractual obligations, security, fraud prevention, legal compliance, accounting, dispute resolution, and legitimate operational needs. Deletion may be delayed by backups or legal retention obligations. Data no longer needed may be deleted or anonymized.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              13. Security
            </h2>
            <p>
              We use reasonable technical and organizational measures appropriate to the risks, such as access controls, authentication, encryption in transit (TLS 1.3), logging, monitoring, backups, and least-privilege practices where appropriate.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              14. International Transfers
            </h2>
            <p>
              Personal data may be processed outside the country where it was collected. Where required, we use lawful transfer mechanisms and safeguards. For EU/EEA transfers, applicable Standard Contractual Clauses or another lawful mechanism may be used.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              15. GDPR/EEA and UK Rights
            </h2>
            <p>
              Where GDPR/UK GDPR applies, individuals may have rights including access, rectification, erasure, restriction, objection, portability, withdrawal of consent where applicable, and rights relating to certain automated decision-making. Requests will be handled within legally applicable periods. Where SynaptiFi acts as a processor, the customer/controller remains responsible for responding to data-subject requests.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              16. California Privacy Rights (CCPA/CPRA)
            </h2>
            <p>
              Where CCPA/CPRA applies, eligible California residents may have rights including know/access, delete, correct, opt out of sale/sharing where applicable, limit certain uses of sensitive personal information where applicable, and non-discrimination. We do not sell or share personal information for behavioral advertising.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              17. India Privacy (DPDP Act, 2023)
            </h2>
            <p>
              SynaptiFi complies with the Digital Personal Data Protection Act, 2023 (DPDP), respecting user rights, notice obligations, and secure handling of financial data for Indian enterprises.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              18. Children's Data
            </h2>
            <p>
              The Service is intended strictly for business/professional use and is not directed to children under 18.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              19. Automated Decision-Making
            </h2>
            <p>
              SynaptiFi automates financial workflow actions such as reconciliation suggestions. These are operational software tools for enterprise AP/AR teams and are not decisions about individual legal rights or employment eligibility.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              20. Your Requests
            </h2>
            <p>
              You may contact us to request access, correction, deletion, objection, restriction, or portability under applicable law. Inquiries can be submitted to our privacy team directly.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              21. Complaints
            </h2>
            <p>
              If you have a privacy concern, please contact us first at privacy@synaptifi.com. You may also contact your competent regional data-protection supervisory authority.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              22. Policy Changes
            </h2>
            <p>
              We may update this Policy as our services evolve. Notice of material changes will be posted and effective date updated.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              23. Privacy Contact
            </h2>
            <div className="p-4 rounded-xl bg-slate-100 border border-slate-200 text-xs space-y-1 font-mono">
              <p><strong>Legal Entity:</strong> SynaptiFi Technologies Inc. / SynaptiFi Private Limited</p>
              <p><strong>Privacy Email:</strong> privacy@synaptifi.com</p>
              <p><strong>Website:</strong> https://synaptifi.com</p>
              <p><strong>Contact Page:</strong> <Link href="/contact" className="text-indigo-600 underline">https://synaptifi.com/contact</Link></p>
            </div>
          </section>

          {/* Operational Documents */}
          <section className="space-y-3 pt-4 border-t border-slate-200">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              Operational Compliance Documents
            </h2>
            <ul className="space-y-1.5 list-disc pl-5 text-xs text-slate-600">
              <li>Data Processing Addendum (DPA) for B2B customers where required.</li>
              <li>Subprocessor List with provider, purpose, data categories, and transfer location.</li>
              <li>Security/Technical and Organizational Measures (TOMs) document.</li>
              <li>Data-retention schedule and automated purging processes.</li>
              <li><strong>Contact Us Page:</strong> Dedicated Contact Us page published with verified legal entity address, contact email, and support phone number.</li>
              <li><strong>Refund &amp; Cancellation Policy:</strong> Published at a stable URL (<Link href="/refunds" className="text-indigo-600 underline">https://synaptifi.com/refunds</Link>) clarifying SaaS non-refundability terms.</li>
            </ul>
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
            <Link href="/refunds" className="hover:text-indigo-600">Refund Policy</Link>
            <span>•</span>
            <Link href="/contact" className="hover:text-indigo-600">Contact Us</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
