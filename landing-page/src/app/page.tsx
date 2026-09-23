'use client'

import Navbar from '@/components/Navbar'
import HeroSection from '@/components/HeroSection'
import ProcessSection from '@/components/ProcessSection'
import InteractiveSimulator from '@/components/InteractiveSimulator'
import FeaturesSection from '@/components/FeaturesSection'
import RoiCalculator from '@/components/RoiCalculator'
import ComparisonSection from '@/components/ComparisonSection'
import PricingSection from '@/components/PricingSection'
import SecuritySection from '@/components/SecuritySection'
import Footer from '@/components/Footer'

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900 selection:bg-indigo-600 selection:text-white">
      {/* Top Floating Glass Navigation */}
      <Navbar />

      <main className="flex-1">
        {/* 1. Hero Section with 3D Core Nucleus */}
        <HeroSection />

        {/* 2. Interactive 3D Working Process Pipeline */}
        <ProcessSection />

        {/* 3. Live 3D Reconciliation Simulator Workbench */}
        <InteractiveSimulator />

        {/* 4. Enterprise Capabilities & Modules */}
        <FeaturesSection />

        {/* 5. Capital ROI & Labor Hours Calculator */}
        <RoiCalculator />

        {/* 6. Architecture Comparison: SynaptiFi vs Legacy ERP */}
        <ComparisonSection />

        {/* 7. Multi-Tier Subscription Pricing & 3-Day Free Trial */}
        <PricingSection />

        {/* 8. Bank-Grade Security & Multi-Tenant Isolation */}
        <SecuritySection />

        {/* 9. Final High-Impact Call to Action Banner */}
        <section className="py-20 relative overflow-hidden bg-gradient-to-b from-white via-indigo-50/40 to-slate-50 border-t border-slate-200">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6 relative z-10">
            <h2 className="text-3xl sm:text-5xl font-black text-slate-900 tracking-tight">
              Ready to Automate with{' '}
              <span className="bg-gradient-to-r from-indigo-600 via-purple-600 to-emerald-600 bg-clip-text text-transparent">
                SynaptiFi?
              </span>
            </h2>
            <p className="text-sm sm:text-base text-slate-600 max-w-xl mx-auto leading-relaxed">
              Experience straight-through processing, zero data leakage, and autonomous finance
              operations today.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-4">
              <a
                href="http://localhost:5173"
                target="_blank"
                rel="noreferrer"
                className="w-full sm:w-auto px-8 py-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm transition-all shadow-xl shadow-indigo-600/25 active:scale-95"
              >
                Launch Enterprise SynaptiFi App
              </a>
              <a
                href="#process"
                className="w-full sm:w-auto px-8 py-4 rounded-xl bg-white hover:bg-slate-50 text-slate-800 font-semibold text-sm border border-slate-300 transition-colors shadow-xs hover:border-slate-400"
              >
                Replay 3D Pipeline
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* Modern Footer */}
      <Footer />
    </div>
  )
}
