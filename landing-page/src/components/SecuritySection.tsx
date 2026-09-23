'use client'

import React from 'react'
import { ShieldCheck, Lock, KeyRound, FileCheck, Server, EyeOff } from 'lucide-react'

export default function SecuritySection() {
  const securityPillars = [
    {
      icon: EyeOff,
      title: 'Zero Data Leakage Multi-Tenancy',
      description:
        'Every single invoice, transaction, duplicate candidate, reminder, and alert issue is cryptographically bound to the authenticated User ID. No tenant can ever view, query, or resolve another tenant&apos;s financial records.',
    },
    {
      icon: Lock,
      title: 'Obfuscated Identifier Architecture',
      description:
        'Raw database auto-increment keys are never exposed across client interfaces or exports. The platform strictly presents document-derived invoice numbers and unique transaction references.',
    },
    {
      icon: KeyRound,
      title: 'AES-256-GCM Cryptographic Storage',
      description:
        'All sensitive banking tokens, OCR payload buffers, and vendor communications are encrypted with AES-256 at rest and TLS 1.3 in transit.',
    },
    {
      icon: FileCheck,
      title: 'Immutable Audit Trail Verification',
      description:
        'Every autonomous match, split allocation, and human exception resolution registers a timestamped signature with full reasoning logs for SOX and external auditor compliance.',
    },
    {
      icon: Server,
      title: 'Self-Contained On-Premise / Hybrid VPC',
      description:
        'Deployable within your own AWS/GCP/Azure Kubernetes cluster or on-premise air-gapped environment with zero external model dependency if desired.',
    },
    {
      icon: ShieldCheck,
      title: 'Continuous Automated Pen-Testing',
      description:
        'Automated static and dynamic vulnerability scans run on every CI/CD pipeline deployment to ensure zero OWASP Top 10 vulnerabilities.',
    },
  ]

  return (
    <section id="security" className="py-20 md:py-28 relative border-t border-slate-200 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto space-y-4 mb-16">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-mono shadow-xs">
            <ShieldCheck className="h-3.5 w-3.5 text-indigo-600" />
            <span>ENTERPRISE GRADE PERIMETER</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 tracking-tight">
            Bank-Grade Security by Design
          </h2>
          <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
            We understand corporate treasury is the most sensitive asset in your enterprise.
            Security and strict isolation are built into the bedrock of SynaptiFi.
          </p>
        </div>

        {/* Security Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {securityPillars.map((pillar, idx) => {
            const Icon = pillar.icon
            return (
              <div
                key={idx}
                className="p-6 rounded-3xl bg-slate-50/70 border border-slate-200/90 hover:border-indigo-300 hover:bg-white hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-600 w-fit">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{pillar.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{pillar.description}</p>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
