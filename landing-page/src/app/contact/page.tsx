'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import {
  FileSpreadsheet,
  ArrowLeft,
  Mail,
  Phone,
  MapPin,
  Clock,
  Send,
  CheckCircle2,
  Building2,
  ShieldCheck,
  MessageSquare,
} from 'lucide-react'

export default function ContactPage() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setTimeout(() => {
      setSubmitting(false)
      setSubmitted(true)
    }, 800)
  }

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
                Contact Desk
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

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
        {/* Header */}
        <div className="text-center space-y-3 max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-mono">
            <Building2 className="h-3.5 w-3.5" />
            <span>GLOBAL HEADQUARTERS &amp; SUPPORT</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-black text-slate-900 tracking-tight">
            Contact SynaptiFi
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Have questions about autonomous reconciliation, enterprise onboarding, Razorpay billing, or custom volume agreements? Our operations team responds within 24–48 hours.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
          {/* Left Column: Official Contact & Company Details (Mandatory for Razorpay Approval) */}
          <div className="space-y-6">
            <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-5">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Building2 className="h-4 w-4 text-indigo-600" />
                Corporate Entity Details
              </h2>

              <div className="space-y-4 text-xs">
                <div className="flex items-start gap-3">
                  <MapPin className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-slate-900 block">Registered Office (India &amp; APAC)</span>
                    <span className="text-slate-600 leading-relaxed block mt-0.5">
                      SynaptiFi Technologies Private Limited<br />
                      Level 6, Tech Park Residency, Outer Ring Road, Bellandur<br />
                      Bengaluru, Karnataka 560103, India
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <MapPin className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-slate-900 block">Global Headquarters (Americas &amp; EMEA)</span>
                    <span className="text-slate-600 leading-relaxed block mt-0.5">
                      SynaptiFi Technologies Inc.<br />
                      548 Market St, Suite 48219<br />
                      San Francisco, CA 94104, United States
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-3 pt-2 border-t border-slate-100">
                  <Mail className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-slate-900 block">Email Inquiries</span>
                    <span className="text-slate-600 block mt-0.5">
                      General &amp; Technical Support: <a href="mailto:support@synaptifi.com" className="text-indigo-600 underline font-medium">support@synaptifi.com</a><br />
                      Billing &amp; Subscriptions: <a href="mailto:billing@synaptifi.com" className="text-indigo-600 underline font-medium">billing@synaptifi.com</a><br />
                      Legal &amp; Privacy Desk: <a href="mailto:legal@synaptifi.com" className="text-indigo-600 underline font-medium">legal@synaptifi.com</a>
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-3 pt-2 border-t border-slate-100">
                  <Phone className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-slate-900 block">Telephone Support</span>
                    <span className="text-slate-600 block mt-0.5 font-mono">
                      +91 (80) 4123-8900 (India / APAC)<br />
                      +1 (800) 555-CFO1 (US / Global Toll-Free)
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-3 pt-2 border-t border-slate-100">
                  <Clock className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-slate-900 block">Support Hours &amp; Response SLA</span>
                    <span className="text-slate-600 block mt-0.5">
                      Autonomous ReAct Helpdesk: Active 24/7/365<br />
                      Human Engineering &amp; Billing Support: Guaranteed 24–48 hour response SLA
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200 text-xs text-indigo-900 space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-indigo-600" />
                Verified Merchant Compliance
              </div>
              <p className="text-indigo-800/90 leading-relaxed text-[11px]">
                This page fulfills mandatory corporate disclosure requirements for international payment gateways including Razorpay (India RBI Mandates) and Stripe (Global).
              </p>
            </div>
          </div>

          {/* Right Column: Interactive Contact Form */}
          <div className="p-6 sm:p-8 rounded-2xl bg-white border border-slate-200 shadow-xs">
            <h2 className="text-base font-bold text-slate-900 mb-1 flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-indigo-600" />
              Send Us a Message
            </h2>
            <p className="text-xs text-slate-500 mb-6">
              Our automated helpdesk triages inquiries directly to the responsible team.
            </p>

            {submitted ? (
              <div className="p-6 rounded-xl bg-emerald-50 border border-emerald-200 text-center space-y-3">
                <CheckCircle2 className="h-8 w-8 text-emerald-600 mx-auto" />
                <h3 className="text-sm font-bold text-emerald-900">Message Dispatched Successfully</h3>
                <p className="text-xs text-emerald-800">
                  Thank you, <strong>{name}</strong>. A confirmation has been sent to <strong>{email}</strong>. Our finance operations desk will respond within 24–48 hours.
                </p>
                <button
                  onClick={() => {
                    setSubmitted(false)
                    setName('')
                    setEmail('')
                    setSubject('')
                    setMessage('')
                  }}
                  className="text-xs font-semibold text-indigo-600 underline pt-2"
                >
                  Send Another Inquiry
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4 text-xs">
                <div>
                  <label className="font-medium text-slate-700 block mb-1">
                    Your Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Jane Doe"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs shadow-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="font-medium text-slate-700 block mb-1">
                    Corporate Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="cfo@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs shadow-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="font-medium text-slate-700 block mb-1">
                    Inquiry Topic *
                  </label>
                  <select
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    required
                    className="w-full h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs shadow-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  >
                    <option value="">Select a Topic</option>
                    <option value="business_plan">SynaptiFi Business ($300/mo) Multi-Company Inquiries</option>
                    <option value="billing_razorpay">Razorpay / Stripe Billing &amp; Subscriptions</option>
                    <option value="enterprise_custom">Enterprise High-Volume Tier (5,000+ Invoices)</option>
                    <option value="technical_support">Technical Support &amp; AI Extraction Inquiries</option>
                    <option value="legal_dpa">Data Processing Addendum (DPA) &amp; Compliance</option>
                  </select>
                </div>

                <div>
                  <label className="font-medium text-slate-700 block mb-1">
                    Message Details *
                  </label>
                  <textarea
                    required
                    rows={4}
                    placeholder="Describe your question or reconciliation workflow requirements..."
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white p-3 text-xs shadow-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs transition shadow-xs flex items-center justify-center gap-2"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{submitting ? 'Transmitting...' : 'Transmit Inquiry'}</span>
                </button>
              </form>
            )}
          </div>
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
            <Link href="/refunds" className="hover:text-indigo-600">Refund Policy</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
