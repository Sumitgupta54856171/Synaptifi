import React from 'react'
import { LifeBuoy, Clock } from 'lucide-react'

export const SupportHeaderBanner: React.FC = () => {
  return (
    <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-slate-800 text-white rounded-2xl p-6 sm:p-8 shadow-xl relative overflow-hidden">
      <div className="absolute -right-12 -bottom-12 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
            <Clock className="w-3.5 h-3.5 text-indigo-400" />
            Guaranteed Response: 24 to 48 Hours SLA
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white flex items-center gap-3">
            <LifeBuoy className="w-8 h-8 text-indigo-400" />
            Customer Support & AI Helpdesk
          </h1>
          <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
            Immediate assistance from our strictly scoped AI Support Specialist, or submit a formal engineering ticket with attachments for priority resolution within 24 to 48 hours.
          </p>
        </div>

        {/* SLA Quick Status Indicator */}
        <div className="bg-white/10 backdrop-blur-md rounded-xl p-4 border border-white/15 flex flex-col gap-2 min-w-[220px]">
          <div className="text-xs font-semibold text-slate-300 flex items-center justify-between">
            <span>SLA Response Window</span>
            <span className="text-emerald-400 font-mono text-[11px]">ACTIVE</span>
          </div>
          <div className="text-lg font-bold text-white flex items-center gap-2">
            <Clock className="w-5 h-5 text-indigo-400" />
            24h / 48h Turnaround
          </div>
          <p className="text-[11px] text-slate-300 leading-snug">
            High/Critical issues: &lt;24h<br />
            Normal inquiries: &lt;48h
          </p>
        </div>
      </div>
    </div>
  )
}
