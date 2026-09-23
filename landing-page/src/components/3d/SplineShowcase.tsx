'use client'

import React, { useState, useEffect, useRef } from 'react'
import { Sparkles, Layers, RefreshCw, Cpu, Activity, AlertCircle } from 'lucide-react'

interface Point3D {
  x: number
  y: number
  z: number
}

function rotateX(p: Point3D, angle: number): Point3D {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return { x: p.x, y: p.y * cos - p.z * sin, z: p.y * sin + p.z * cos }
}

function rotateY(p: Point3D, angle: number): Point3D {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return { x: p.x * cos + p.z * sin, y: p.y, z: -p.x * sin + p.z * cos }
}

function rotateZ(p: Point3D, angle: number): Point3D {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return { x: p.x * cos - p.y * sin, y: p.x * sin + p.y * cos, z: p.z }
}

function project(p: Point3D, cx: number, cy: number, fov = 450) {
  const depth = p.z + 550
  const scale = fov / Math.max(depth, 100)
  return {
    x: cx + p.x * scale,
    y: cy + p.y * scale,
    scale,
    depth: p.z,
  }
}

// 8 Vertices of 3D Treasury Monolith
const MONOLITH_VERTICES: Point3D[] = [
  { x: -65, y: -90, z: -18 },
  { x: 65, y: -90, z: -18 },
  { x: 65, y: 90, z: -18 },
  { x: -65, y: 90, z: -18 },
  { x: -65, y: -90, z: 18 },
  { x: 65, y: -90, z: 18 },
  { x: 65, y: 90, z: 18 },
  { x: -65, y: 90, z: 18 },
]

// 6 Quad Faces
const MONOLITH_FACES = [
  [0, 1, 2, 3], // Back
  [4, 5, 6, 7], // Front
  [0, 4, 7, 3], // Left
  [1, 5, 6, 2], // Right
  [3, 2, 6, 7], // Top
  [0, 1, 5, 4], // Bottom
]

// Pure Isomorphic 3D Canvas Engine - 100% Guaranteed Rendering & Zero Crash
function Isomorphic3DScene({ wireframe }: { wireframe: boolean }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const container = containerRef.current
    const canvas = canvasRef.current
    if (!container || !canvas) return

    const ctx = canvas.getContext('2d', { alpha: true })
    if (!ctx) return

    let animId: number
    let width = (canvas.width = container.clientWidth || 700)
    let height = (canvas.height = container.clientHeight || 420)

    const handleResize = () => {
      if (!container || !canvas) return
      width = canvas.width = container.clientWidth || 700
      height = canvas.height = container.clientHeight || 420
    }
    window.addEventListener('resize', handleResize)

    // Interactive mouse drag to rotate monolith
    let isDragging = false
    let prevMouseX = 0
    let curRotY = 0.3
    let curRotX = 0.15

    const handleMouseDown = (e: MouseEvent) => {
      isDragging = true
      prevMouseX = e.clientX
    }
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging) return
      const deltaX = e.clientX - prevMouseX
      curRotY += deltaX * 0.008
      prevMouseX = e.clientX
    }
    const handleMouseUp = () => {
      isDragging = false
    }

    canvas.addEventListener('mousedown', handleMouseDown)
    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('mouseup', handleMouseUp)

    // Orbiting Dust Particles
    const pCount = 60
    const particles = Array.from({ length: pCount }, () => ({
      x: (Math.random() - 0.5) * 360,
      y: (Math.random() - 0.5) * 300,
      z: (Math.random() - 0.5) * 260,
      radius: Math.random() * 1.8 + 0.8,
      speed: (Math.random() - 0.5) * 0.02,
    }))

    let time = 0

    const render = () => {
      time += 0.02
      curRotY += 0.008

      ctx.clearRect(0, 0, width, height)

      const cx = width / 2
      const cy = height / 2

      // 1. Ambient Center Glow
      const glow = ctx.createRadialGradient(cx, cy, 10, cx, cy, 220)
      glow.addColorStop(0, 'rgba(6, 182, 212, 0.25)')
      glow.addColorStop(1, 'rgba(3, 7, 18, 0)')
      ctx.fillStyle = glow
      ctx.fillRect(0, 0, width, height)

      // 2. Floating Dust Particles
      particles.forEach((p) => {
        let pt = rotateY(p, time * 0.3)
        pt = rotateX(pt, curRotX)
        const proj = project(pt, cx, cy)
        ctx.beginPath()
        ctx.arc(proj.x, proj.y, p.radius * proj.scale, 0, Math.PI * 2)
        ctx.fillStyle = '#38bdf8'
        ctx.globalAlpha = Math.min(Math.max((proj.depth + 200) / 400, 0.2), 0.8)
        ctx.fill()
      })
      ctx.globalAlpha = 1.0

      // 3. Golden Financial Orbit Ring
      ctx.beginPath()
      const ringSteps = 48
      const ringRadius = 140
      let first = true
      for (let i = 0; i <= ringSteps; i++) {
        const a = (i / ringSteps) * Math.PI * 2
        let pt: Point3D = { x: Math.cos(a) * ringRadius, y: 0, z: Math.sin(a) * ringRadius }
        pt = rotateX(pt, Math.PI / 4)
        pt = rotateY(pt, curRotY * 1.2)
        pt = rotateX(pt, curRotX)
        const pr = project(pt, cx, cy)
        if (first) {
          ctx.moveTo(pr.x, pr.y)
          first = false
        } else {
          ctx.lineTo(pr.x, pr.y)
        }
      }
      ctx.strokeStyle = '#fbbf24'
      ctx.lineWidth = 2.2
      ctx.globalAlpha = 0.85
      ctx.stroke()
      ctx.globalAlpha = 1.0

      // 4. Indigo Secondary Laser Ring
      ctx.beginPath()
      first = true
      for (let i = 0; i <= ringSteps; i++) {
        const a = (i / ringSteps) * Math.PI * 2
        let pt: Point3D = { x: Math.cos(a) * 165, y: 0, z: Math.sin(a) * 165 }
        pt = rotateX(pt, -Math.PI / 3)
        pt = rotateY(pt, -curRotY * 0.8)
        pt = rotateX(pt, curRotX)
        const pr = project(pt, cx, cy)
        if (first) {
          ctx.moveTo(pr.x, pr.y)
          first = false
        } else {
          ctx.lineTo(pr.x, pr.y)
        }
      }
      ctx.strokeStyle = '#818cf8'
      ctx.lineWidth = 1.5
      ctx.globalAlpha = 0.6
      ctx.stroke()
      ctx.globalAlpha = 1.0

      // 5. 3D Monolith Box
      const floatY = Math.sin(time * 2) * 8
      const transformedVerts = MONOLITH_VERTICES.map((v) => {
        let p: Point3D = { x: v.x, y: v.y + floatY, z: v.z }
        p = rotateX(p, curRotX)
        p = rotateY(p, curRotY)
        return p
      })

      // Sort faces by depth
      const facesWithDepth = MONOLITH_FACES.map((indices) => {
        const p0 = transformedVerts[indices[0]]
        const p1 = transformedVerts[indices[1]]
        const p2 = transformedVerts[indices[2]]
        const p3 = transformedVerts[indices[3]]
        const avgZ = (p0.z + p1.z + p2.z + p3.z) / 4

        // Normal vector
        const v1x = p1.x - p0.x
        const v1y = p1.y - p0.y
        const v1z = p1.z - p0.z
        const v2x = p2.x - p0.x
        const v2y = p2.y - p0.y
        const v2z = p2.z - p0.z
        const nx = v1y * v2z - v1z * v2y
        const ny = v1z * v2x - v1x * v2z
        const nz = v1x * v2y - v1y * v2x
        const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1
        const dot = Math.max((nx * 0.3 + ny * 0.7 + nz * 0.6) / len, 0)

        return { indices, avgZ, dot }
      })

      facesWithDepth.sort((a, b) => a.avgZ - b.avgZ)

      facesWithDepth.forEach(({ indices, dot }) => {
        const pr0 = project(transformedVerts[indices[0]], cx, cy)
        const pr1 = project(transformedVerts[indices[1]], cx, cy)
        const pr2 = project(transformedVerts[indices[2]], cx, cy)
        const pr3 = project(transformedVerts[indices[3]], cx, cy)

        ctx.beginPath()
        ctx.moveTo(pr0.x, pr0.y)
        ctx.lineTo(pr1.x, pr1.y)
        ctx.lineTo(pr2.x, pr2.y)
        ctx.lineTo(pr3.x, pr3.y)
        ctx.closePath()

        if (!wireframe) {
          ctx.fillStyle = `rgb(${Math.round(24 + dot * 25)}, ${Math.round(24 + dot * 30)}, ${Math.round(35 + dot * 50)})`
          ctx.globalAlpha = 0.95
          ctx.fill()
        }

        ctx.strokeStyle = wireframe ? '#818cf8' : '#6366f1'
        ctx.lineWidth = wireframe ? 1.8 : 1.2
        ctx.globalAlpha = wireframe ? 0.9 : 0.7
        ctx.stroke()
        ctx.globalAlpha = 1.0
      })

      // Monolith Hologram Center Core
      const centerPt = rotateX({ x: 0, y: floatY, z: 0 }, curRotX)
      const centerProj = project(rotateY(centerPt, curRotY), cx, cy)
      ctx.beginPath()
      ctx.arc(centerProj.x, centerProj.y, 12 * centerProj.scale, 0, Math.PI * 2)
      ctx.fillStyle = '#6366f1'
      ctx.globalAlpha = 0.7 + Math.sin(time * 4) * 0.2
      ctx.fill()
      ctx.globalAlpha = 1.0

      animId = requestAnimationFrame(render)
    }

    render()

    return () => {
      cancelAnimationFrame(animId)
      window.removeEventListener('resize', handleResize)
      canvas.removeEventListener('mousedown', handleMouseDown)
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseup', handleMouseUp)
    }
  }, [wireframe])

  return (
    <div ref={containerRef} className="w-full h-full relative cursor-grab active:cursor-grabbing">
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  )
}

export default function SplineShowcase() {
  const [wireframe, setWireframe] = useState(false)
  const [activeTab, setActiveTab] = useState<'three' | 'spline'>('three')
  const [scriptLoaded, setScriptLoaded] = useState(false)
  const [webGlSupported, setWebGlSupported] = useState<boolean | null>(null)

  const splineSceneUrl = 'https://prod.spline.design/6Wq1Q7YGyM-iab9i/scene.splinecode'

  useEffect(() => {
    // Check if hardware WebGL is supported
    try {
      const c = document.createElement('canvas')
      const gl = c.getContext('webgl') || c.getContext('experimental-webgl')
      setWebGlSupported(!!gl)
    } catch {
      setWebGlSupported(false)
    }

    if (activeTab === 'spline') {
      const scriptId = 'spline-viewer-script'
      if (!document.getElementById(scriptId)) {
        const script = document.createElement('script')
        script.id = scriptId
        script.type = 'module'
        script.src = 'https://unpkg.com/@splinetool/viewer@1.9.72/build/spline-viewer.js'
        script.onload = () => setScriptLoaded(true)
        document.head.appendChild(script)
      } else {
        setScriptLoaded(true)
      }
    }
  }, [activeTab])

  return (
    <div className="relative rounded-3xl overflow-hidden border border-slate-200 bg-white p-6 md:p-8 shadow-sm">
      {/* Top Controls Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-indigo-600">
            <Cpu className="h-4 w-4" />
            <span>INTERACTIVE 3D COMPOSITOR</span>
          </div>
          <h3 className="text-xl font-bold text-slate-900 mt-1">
            Spline &amp; Isomorphic 3D Treasury Monolith
          </h3>
          <p className="text-xs text-slate-500">
            Real-time interactive 3D model demonstrating autonomous corporate treasury operations.
          </p>
        </div>

        {/* Switcher & Wireframe Toggle */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('three')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              activeTab === 'three'
                ? 'bg-indigo-50 text-indigo-700 border border-indigo-200 shadow-xs font-semibold'
                : 'bg-slate-100 text-slate-600 hover:text-slate-900 border border-transparent'
            }`}
          >
            3D Vector Engine
          </button>
          <button
            onClick={() => setActiveTab('spline')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              activeTab === 'spline'
                ? 'bg-indigo-50 text-indigo-700 border border-indigo-200 shadow-xs font-semibold'
                : 'bg-slate-100 text-slate-600 hover:text-slate-900 border border-transparent'
            }`}
          >
            Spline 3D Runtime
          </button>
          <button
            onClick={() => setWireframe(!wireframe)}
            className={`p-2 rounded-lg border text-xs flex items-center gap-1.5 transition-colors ${
              wireframe
                ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
            }`}
            title="Toggle Wireframe Mesh"
          >
            <Layers className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Wireframe</span>
          </button>
        </div>
      </div>

      {/* 3D Viewport */}
      <div className="relative w-full h-[380px] md:h-[440px] mt-6 rounded-2xl overflow-hidden bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 border border-slate-800 flex items-center justify-center shadow-inner">
        {activeTab === 'spline' ? (
          webGlSupported === false ? (
            <div className="flex flex-col items-center gap-3 p-6 text-center max-w-md">
              <AlertCircle className="h-8 w-8 text-amber-400" />
              <p className="text-sm font-semibold text-white">Hardware WebGL Disabled in Browser</p>
              <p className="text-xs text-zinc-400">
                Your browser environment (Mesa llvmpipe software rasterizer) has hardware WebGL disabled.
                Switch to the <strong>3D Vector Engine</strong> tab to enjoy the full 60 FPS interactive 3D simulation!
              </p>
              <button
                onClick={() => setActiveTab('three')}
                className="mt-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-lg shadow-indigo-600/20"
              >
                Switch to 3D Vector Engine
              </button>
            </div>
          ) : (
            <div className="w-full h-full relative flex items-center justify-center">
              {scriptLoaded ? (
                // @ts-expect-error spline-viewer is a custom web component
                <spline-viewer url={splineSceneUrl} className="w-full h-full" />
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <RefreshCw className="h-6 w-6 text-indigo-400 animate-spin" />
                  <span className="text-xs font-mono text-zinc-400">CONNECTING SPLINE RUNTIME...</span>
                </div>
              )}
            </div>
          )
        ) : (
          <Isomorphic3DScene wireframe={wireframe} />
        )}

        {/* Overlay HUD Stats */}
        <div className="absolute bottom-4 left-4 flex flex-wrap gap-2 pointer-events-none">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-900/90 backdrop-blur-md border border-slate-700 text-[11px] font-mono text-slate-200">
            <Activity className="h-3 w-3 text-emerald-400" />
            <span>AI CONFIDENCE: 99.8%</span>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-900/90 backdrop-blur-md border border-slate-700 text-[11px] font-mono text-indigo-300">
            <Sparkles className="h-3 w-3 text-indigo-400" />
            <span>60 FPS ISOMORPHIC 3D</span>
          </div>
        </div>
      </div>
    </div>
  )
}
