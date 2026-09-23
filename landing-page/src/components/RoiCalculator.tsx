'use client'

import React, { useState, useId } from 'react'
import { Calculator, DollarSign, Clock, ShieldAlert, Sparkles, ArrowRight } from 'lucide-react'

export default function RoiCalculator() {
  const [monthlyInvoices, setMonthlyInvoices] = useState(2500)
  const [hourlyWage, setHourlyWage] = useState(55)
  const invoicesInputId = useId()
  const wageInputId = useId()

  // Mathematical modeling based on corporate finance benchmarks:
  // Manual processing avg: 10 mins per invoice (0.166 hrs)
  // SynaptiFi automation rate: 94.2%
  const manualHoursPerMonth = Math.round(monthlyInvoices * 0.16)
  const hoursSavedPerMonth = Math.round(manualHoursPerMonth * 0.942)
  const monthlyCostSavings = hoursSavedPerMonth * hourlyWage
  const annualSavings = monthlyCostSavings * 12
  // Estimated duplicate & fraud leakage prevented (~0.8% of invoice volume, avg invoice $3,200)
  const leakagePreventedAnnual = Math.round(monthlyInvoices * 3200 * 0.008 * 12)

  return (
    <section id="roi" className="py-20 md:py-28 relative border-t border-slate-200 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto space-y-4 mb-16">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-mono shadow-xs">
            <Calculator className="h-3.5 w-3.5 text-indigo-600" />
            <span>ROI &amp; CAPITAL PRESERVATION CALCULATOR</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 tracking-tight">
            Quantify Your Autonomous Financial Return
          </h2>
          <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
            See how much your enterprise saves by replacing manual bookkeeping and spreadsheet
            reconciliations with SynaptiFi Finance.
          </p>
        </div>

        {/* Interactive Workbench */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 bg-white border border-slate-200 rounded-3xl p-6 sm:p-10 shadow-sm">
          {/* Left Controls */}
          <div className="lg:col-span-6 space-y-8">
            {/* Slider 1: Monthly Invoices */}
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <label htmlFor={invoicesInputId} className="text-sm font-semibold text-slate-700">
                  Monthly Invoices Processed
                </label>
                <span className="font-mono text-lg font-bold text-emerald-600">
                  {monthlyInvoices.toLocaleString()} <span className="text-xs text-slate-500">docs/mo</span>
                </span>
              </div>
              <input
                id={invoicesInputId}
                type="range"
                min="200"
                max="15000"
                step="100"
                value={monthlyInvoices}
                onChange={(e) => setMonthlyInvoices(Number(e.target.value))}
                className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
              />
              <div className="flex justify-between text-[11px] font-mono text-slate-400">
                <span>200</span>
                <span>5,000</span>
                <span>10,000</span>
                <span>15,000+</span>
              </div>
            </div>

            {/* Slider 2: Accounting Hourly Wage */}
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <label htmlFor={wageInputId} className="text-sm font-semibold text-slate-700">
                  Average Finance / AP Team Hourly Cost
                </label>
                <span className="font-mono text-lg font-bold text-indigo-600">
                  ${hourlyWage} <span className="text-xs text-slate-500">/ hour</span>
                </span>
              </div>
              <input
                id={wageInputId}
                type="range"
                min="35"
                max="150"
                step="5"
                value={hourlyWage}
                onChange={(e) => setHourlyWage(Number(e.target.value))}
                className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-purple-600"
              />
              <div className="flex justify-between text-[11px] font-mono text-slate-400">
                <span>$35/hr</span>
                <span>$65/hr</span>
                <span>$100/hr</span>
                <span>$150/hr</span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs text-slate-600">
              <div className="flex items-center gap-2 text-indigo-600 font-semibold">
                <Sparkles className="h-4 w-4" />
                <span>BENCHMARK ASSUMPTIONS</span>
              </div>
              <p>
                Calculations assume 94.2% autonomous straight-through reconciliation rate, 180ms
                processing time, and 48-hour automated escalation dispute resolution cycle.
              </p>
            </div>
          </div>

          {/* Right Results Dashboard */}
          <div className="lg:col-span-6 flex flex-col justify-between p-6 sm:p-8 rounded-2xl bg-gradient-to-br from-slate-50 to-indigo-50/40 border border-slate-200 space-y-6">
            <div>
              <span className="text-xs font-mono text-slate-500 uppercase tracking-wider">
                ESTIMATED ANNUAL VALUE RECOVERED
              </span>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-4xl sm:text-5xl font-black font-mono text-slate-900">
                  ${annualSavings.toLocaleString()}
                </span>
                <span className="text-xs text-slate-500 font-mono">/ year saved</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs">
                <div className="flex items-center gap-2 text-slate-500 text-xs mb-1">
                  <Clock className="h-4 w-4 text-indigo-600" />
                  <span>Labor Hours Saved</span>
                </div>
                <p className="text-2xl font-bold font-mono text-slate-900">
                  {hoursSavedPerMonth.toLocaleString()} <span className="text-xs text-slate-500 font-normal">hrs/mo</span>
                </p>
              </div>

              <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs">
                <div className="flex items-center gap-2 text-slate-500 text-xs mb-1">
                  <ShieldAlert className="h-4 w-4 text-amber-600" />
                  <span>Leakage Prevented</span>
                </div>
                <p className="text-2xl font-bold font-mono text-amber-600">
                  ${(leakagePreventedAnnual / 1000).toFixed(1)}k <span className="text-xs text-slate-500 font-normal">/ yr</span>
                </p>
              </div>
            </div>

            <a
              href="http://localhost:5173"
              target="_blank"
              rel="noreferrer"
              className="w-full py-3.5 px-6 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all shadow-md shadow-indigo-600/20 active:scale-95"
            >
              <span>Deploy SynaptiFi in Your Organization</span>
              <ArrowRight className="h-4 w-4" />
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
