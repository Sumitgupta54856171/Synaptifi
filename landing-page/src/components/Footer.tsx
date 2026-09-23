'use client'

import React from 'react'
import Link from 'next/link'
import { FileSpreadsheet, ExternalLink, ShieldCheck } from 'lucide-react'

export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white py-12 md:py-16 text-slate-500 text-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Col 1: Brand & Mission */}
          <div className="md:col-span-2 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white shadow-md shadow-indigo-600/20">
                <FileSpreadsheet className="h-4 w-4" />
              </div>
              <span className="text-base font-bold text-slate-900 tracking-tight">SynaptiFi CFO</span>
            </div>
            <p className="text-slate-500 text-xs max-w-sm leading-relaxed">
              Autonomous Finance Operations. Empowering global finance teams with real-time
              reconciliation, multi-split solvers, 48-hour automated escalation defense, and zero
              data leakage.
            </p>
            <div className="flex items-center gap-2 text-[11px] font-mono text-emerald-600 font-semibold">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>AUTONOMOUS ENGINE: 100% OPERATIONAL</span>
            </div>
          </div>

          {/* Col 2: Navigation */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-slate-900 uppercase tracking-wider font-mono">
              Navigation
            </h4>
            <ul className="space-y-2">
              <li>
                <Link href="/docs" className="text-indigo-600 font-semibold hover:text-indigo-700 transition-colors flex items-center gap-1">
                  <span>Knowledge Base &amp; Docs</span>
                  <span className="text-[9px] font-mono px-1 rounded bg-indigo-50 text-indigo-700">NEW</span>
                </Link>
              </li>
              <li>
                <a href="#process" className="text-slate-600 hover:text-indigo-600 transition-colors">
                  3D Process Pipeline
                </a>
              </li>
              <li>
                <a href="#simulator" className="text-slate-600 hover:text-indigo-600 transition-colors">
                  Live Reconciliation Simulator
                </a>
              </li>
              <li>
                <a href="#features" className="text-slate-600 hover:text-indigo-600 transition-colors">
                  Enterprise Modules
                </a>
              </li>
              <li>
                <a href="#roi" className="text-slate-600 hover:text-indigo-600 transition-colors">
                  Capital ROI Calculator
                </a>
              </li>
              <li>
                <a href="#pricing" className="text-slate-600 hover:text-indigo-600 transition-colors">
                  Subscription Plans
                </a>
              </li>
              <li>
                <a href="#security" className="text-slate-600 hover:text-indigo-600 transition-colors">
                  Security &amp; Isolation
                </a>
              </li>
            </ul>
          </div>

          {/* Col 3: Legal & Trust */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-slate-900 uppercase tracking-wider font-mono">
              Legal &amp; Trust
            </h4>
            <ul className="space-y-2">
              <li>
                <Link href="/terms" className="text-slate-600 hover:text-indigo-600 transition-colors">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="text-slate-600 hover:text-indigo-600 transition-colors">
                  Global Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/refunds" className="text-slate-600 hover:text-indigo-600 transition-colors">
                  Refund &amp; Cancellation
                </Link>
              </li>
              <li>
                <Link href="/contact" className="text-slate-600 hover:text-indigo-600 transition-colors">
                  Contact Us &amp; Office
                </Link>
              </li>
              <li className="pt-1 text-[11px] text-slate-400">
                Razorpay &amp; RBI Compliant
              </li>
            </ul>
          </div>

          {/* Col 4: Portal & Actions */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-slate-900 uppercase tracking-wider font-mono">
              Enterprise Portal
            </h4>
            <div className="space-y-3">
              <a
                href="http://localhost:5173"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs transition-colors shadow-md shadow-indigo-600/20"
              >
                <span>Launch SynaptiFi App</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <p className="text-[11px] text-slate-400 leading-normal">
                Requires active authentication credentials. Strictly isolated by tenant identity.
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-500">
          <p>© {new Date().getFullYear()} SynaptiFi Technologies Inc. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/terms" className="hover:text-indigo-600 transition-colors">Terms of Service</Link>
            <span>•</span>
            <Link href="/privacy" className="hover:text-indigo-600 transition-colors">Privacy Policy</Link>
            <span>•</span>
            <Link href="/refunds" className="hover:text-indigo-600 transition-colors">Refund Policy</Link>
            <span>•</span>
            <Link href="/contact" className="hover:text-indigo-600 transition-colors">Contact Us</Link>
            <span>•</span>
            <span className="text-emerald-600 font-semibold flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5" />
              SOC2 Type II Ready
            </span>
          </div>
        </div>
      </div>
    </footer>
  )
}
