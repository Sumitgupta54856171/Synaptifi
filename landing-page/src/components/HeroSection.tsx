'use client'

import React, { useState, useRef, useEffect } from 'react'
import dynamic from 'next/dynamic'
import {
  ArrowRight,
  Play,
  Pause,
  ExternalLink,
  Film,
} from 'lucide-react'

// Dynamically import 3D Canvas
const Hero3DCanvas = dynamic(() => import('./3d/Hero3DCanvas'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[500px] sm:h-[580px] md:h-[640px] flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="h-10 w-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        <span className="text-xs text-zinc-400 font-mono tracking-wider">
          SYNTHESIZING 3D NEURAL TOPOLOGY...
        </span>
      </div>
    </div>
  ),
})

export default function HeroSection() {
  const [activeStage, setActiveStage] = useState(2)
  const [isVideoPlaying, setIsVideoPlaying] = useState(true)
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    // Autoplay video safely on mount
    if (videoRef.current) {
      videoRef.current.play().catch(() => {
        setIsVideoPlaying(false)
      })
    }
  }, [])

  const toggleVideoPlay = () => {
    if (!videoRef.current) return
    if (videoRef.current.paused) {
      videoRef.current.play()
      setIsVideoPlaying(true)
    } else {
      videoRef.current.pause()
      setIsVideoPlaying(false)
    }
  }

  const stageTags = [
    { id: 0, label: '01. Ingestion', activeColor: 'bg-indigo-50 text-indigo-700 border-indigo-300 font-semibold shadow-xs' },
    { id: 1, label: '02. Extraction', activeColor: 'bg-purple-50 text-purple-700 border-purple-300 font-semibold shadow-xs' },
    { id: 2, label: '03. AI Reconciler', activeColor: 'bg-emerald-50 text-emerald-700 border-emerald-300 font-semibold shadow-xs' },
    { id: 3, label: '04. 48H Defense', activeColor: 'bg-amber-50 text-amber-700 border-amber-300 font-semibold shadow-xs' },
  ]

  return (
    <section className="relative pt-28 pb-16 md:pt-36 md:pb-24 overflow-hidden border-b border-slate-200/80">
      {/* Starting Background Video (Scene_The_Pain_.mp4) - High Visibility */}
      <div className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none z-0">
        <video
          ref={videoRef}
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          className="w-full h-full object-cover object-center opacity-90 sm:opacity-95 transition-opacity duration-500"
        >
          <source src="/Scene_The_Pain_.mp4" type="video/mp4" />
        </video>
        {/* Soft framing gradient: transparent in the center so video is crystal clear */}
        <div className="absolute inset-0 bg-gradient-to-b from-white/40 via-transparent to-white/95" />
      </div>

      {/* Video Control Pill Badge */}
      <div className="absolute top-24 sm:top-28 right-4 sm:right-8 z-20 hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/90 backdrop-blur-md border border-slate-200 text-[11px] text-slate-700 shadow-md">
        <Film className="w-3.5 h-3.5 text-indigo-600" />
        <span className="font-semibold text-slate-800">Background Video: Live</span>
        <button
          type="button"
          onClick={toggleVideoPlay}
          className="ml-1 p-1 rounded-full hover:bg-slate-100 text-slate-600 hover:text-slate-900 transition-colors pointer-events-auto cursor-pointer"
          title={isVideoPlaying ? 'Pause background video' : 'Play background video'}
          aria-label={isVideoPlaying ? 'Pause background video' : 'Play background video'}
        >
          {isVideoPlaying ? <Pause className="w-3 h-3 text-indigo-600" /> : <Play className="w-3 h-3 text-indigo-600 fill-current" />}
        </button>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="text-center max-w-4xl mx-auto space-y-6 bg-white/85 backdrop-blur-md p-6 sm:p-10 rounded-3xl border border-white/80 shadow-2xl shadow-slate-900/5">
          {/* Release Eyebrow Pill */}
          <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-white border border-indigo-200 text-indigo-700 text-xs font-mono shadow-xs">
            <span className="h-2 w-2 rounded-full bg-indigo-600 animate-pulse" />
            <span className="font-semibold tracking-wide">SYNAPTIFI 2.0 ENTERPRISE</span>
            <span className="text-slate-300">|</span>
            <span className="text-slate-600">Autonomous Finance Operations</span>
          </div>

          {/* Hero Headline */}
          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black text-slate-900 tracking-tight leading-[1.1]">
            SynaptiFi{' '}
            <span className="bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-700 bg-clip-text text-transparent">
              CFO
            </span>
          </h1>

          {/* Subtitle */}
          <p className="text-base sm:text-lg text-slate-600 max-w-2xl mx-auto font-normal leading-relaxed">
            Autonomous Finance Operations. Eliminate manual invoice matching, rogue spreadsheets, and delayed reconciliations.
            SynaptiFi Finance executes multi-to-one split reconciliations, detects duplicate anomalies,
            enforces 48-hour automated escalation loops, and protects corporate treasury with zero
            data leakage.
          </p>

          {/* CTA Group */}
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-4">
            <a
              href="#process"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm transition-all shadow-xl shadow-indigo-600/25 active:scale-95"
            >
              <span>Explore 3D Working Process</span>
              <ArrowRight className="h-4 w-4" />
            </a>

            <a
              href="#simulator"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 font-semibold text-sm border border-slate-300 shadow-xs transition-all hover:border-slate-400 active:scale-95"
            >
              <Play className="h-4 w-4 text-indigo-600 fill-current" />
              <span>Launch Live Simulator</span>
            </a>

            <a
              href="http://localhost:5173"
              target="_blank"
              rel="noreferrer"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-3.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 font-medium text-xs border border-slate-200 transition-colors shadow-xs"
            >
              <span>Open SynaptiFi Portal</span>
              <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
            </a>
          </div>

          {/* 3D Core Stage Controls */}
          <div className="pt-4 flex items-center justify-center gap-2 flex-wrap">
            <span className="text-[11px] font-mono text-slate-500 mr-1">STAGE FOCUS:</span>
            {stageTags.map((tag) => (
              <button
                key={tag.id}
                onClick={() => setActiveStage(tag.id)}
                className={`px-3 py-1 rounded-full text-xs font-mono transition-all border ${
                  activeStage === tag.id
                    ? tag.activeColor
                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 shadow-xs'
                }`}
              >
                {tag.label}
              </button>
            ))}
          </div>
        </div>

        {/* 3D Interactive Core Viewport */}
        <div className="mt-8 relative">
          <Hero3DCanvas activeStage={activeStage} />
        </div>

        {/* Proof & Enterprise Metrics Bar */}
        <div className="mt-12 grid grid-cols-2 md:grid-cols-4 gap-4 p-6 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <div className="space-y-1 text-center md:text-left">
            <p className="text-2xl sm:text-3xl font-black font-mono text-slate-900">$2.4B+</p>
            <p className="text-xs text-slate-500 font-medium">Reconciled Corporate Volume</p>
          </div>
          <div className="space-y-1 text-center md:text-left">
            <p className="text-2xl sm:text-3xl font-black font-mono text-emerald-600">99.94%</p>
            <p className="text-xs text-slate-500 font-medium">Autonomous Match Precision</p>
          </div>
          <div className="space-y-1 text-center md:text-left">
            <p className="text-2xl sm:text-3xl font-black font-mono text-indigo-600">48h SLA</p>
            <p className="text-xs text-slate-500 font-medium">Automated Vendor Escalation</p>
          </div>
          <div className="space-y-1 text-center md:text-left">
            <p className="text-2xl sm:text-3xl font-black font-mono text-purple-600">0% Drift</p>
            <p className="text-xs text-slate-500 font-medium">Strict Multi-Tenant Isolation</p>
          </div>
        </div>
      </div>
    </section>
  )
}
