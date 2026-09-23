'use client'

import React, { useEffect, useRef, useState } from 'react'

interface Hero3DCanvasProps {
  activeStage?: number
}

// 3D Math Helper Utilities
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

// Golden ratio for icosahedron vertices
const PHI = (1 + Math.sqrt(5)) / 2
const ICOSA_VERTICES_RAW: Point3D[] = [
  { x: -1, y: PHI, z: 0 },
  { x: 1, y: PHI, z: 0 },
  { x: -1, y: -PHI, z: 0 },
  { x: 1, y: -PHI, z: 0 },
  { x: 0, y: -1, z: PHI },
  { x: 0, y: 1, z: PHI },
  { x: 0, y: -1, z: -PHI },
  { x: 0, y: 1, z: -PHI },
  { x: PHI, y: 0, z: -1 },
  { x: PHI, y: 0, z: 1 },
  { x: -PHI, y: 0, z: -1 },
  { x: -PHI, y: 0, z: 1 },
]

// 20 triangular faces of icosahedron
const ICOSA_FACES = [
  [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
  [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
  [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
  [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
]

export default function Hero3DCanvas({ activeStage = 2 }: Hero3DCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const container = containerRef.current
    const canvas = canvasRef.current
    if (!container || !canvas) return

    const ctx = canvas.getContext('2d', { alpha: true })
    if (!ctx) return

    let animationFrameId: number
    let width = (canvas.width = container.clientWidth || 800)
    let height = (canvas.height = container.clientHeight || 560)

    const handleResize = () => {
      if (!container || !canvas) return
      width = canvas.width = container.clientWidth || 800
      height = canvas.height = container.clientHeight || 560
    }
    window.addEventListener('resize', handleResize)

    // Interactive mouse tracking
    let mouseX = 0
    let mouseY = 0
    let targetRotY = 0
    let targetRotX = 0
    let curRotY = 0
    let curRotX = 0

    const handleMouseMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect()
      mouseX = ((e.clientX - rect.left) / rect.width - 0.5) * 2
      mouseY = ((e.clientY - rect.top) / rect.height - 0.5) * 2
      targetRotY = mouseX * 0.6
      targetRotX = -mouseY * 0.4
    }
    container.addEventListener('mousemove', handleMouseMove)

    // 3D Starfield / Ingestion particles
    const particleCount = 140
    const particles: { x: number; y: number; z: number; radius: number; speed: number; angle: number; color: string }[] = []
    const palette = ['#38bdf8', '#34d399', '#a78bfa', '#f59e0b', '#f43f5e']

    for (let i = 0; i < particleCount; i++) {
      const r = 120 + Math.random() * 260
      const a = Math.random() * Math.PI * 2
      particles.push({
        x: Math.cos(a) * r,
        y: (Math.random() - 0.5) * 280,
        z: Math.sin(a) * r,
        radius: r,
        speed: 0.008 + Math.random() * 0.015,
        angle: a,
        color: palette[i % palette.length],
      })
    }

    // 5 Orbiting Autonomous Module Nodes
    const nodesConfig = [
      { name: 'OCR Ingest', color: '#38bdf8', orbitR: 200, speed: 0.5, yOffset: 30, baseAngle: 0 },
      { name: 'Bank Feeds', color: '#34d399', orbitR: 230, speed: 0.45, yOffset: -40, baseAngle: (Math.PI * 2) / 5 },
      { name: 'AI Reconciler', color: '#a855f7', orbitR: 210, speed: 0.6, yOffset: 50, baseAngle: (Math.PI * 4) / 5 },
      { name: '48H Defense', color: '#f43f5e', orbitR: 240, speed: 0.48, yOffset: -30, baseAngle: (Math.PI * 6) / 5 },
      { name: 'CFO Insights', color: '#fbbf24', orbitR: 220, speed: 0.52, yOffset: 20, baseAngle: (Math.PI * 8) / 5 },
    ]

    const stageThemes = [
      { primary: '#6366f1', glow: 'rgba(99, 102, 241, 0.35)', text: 'STAGE 01: INGESTION' },
      { primary: '#a855f7', glow: 'rgba(168, 85, 247, 0.35)', text: 'STAGE 02: EXTRACTION' },
      { primary: '#10b981', glow: 'rgba(16, 185, 129, 0.35)', text: 'STAGE 03: AI RECONCILER' },
      { primary: '#f59e0b', glow: 'rgba(245, 158, 11, 0.35)', text: 'STAGE 04: SETTLEMENT' },
    ]

    let time = 0

    const render = () => {
      time += 0.02
      curRotY += (targetRotY - curRotY) * 0.06
      curRotX += (targetRotX - curRotX) * 0.06

      ctx.clearRect(0, 0, width, height)

      const cx = width / 2
      const cy = height / 2
      const currentTheme = stageThemes[activeStage] || stageThemes[2]

      // 1. Draw Ambient Background Radial Glow
      const bgGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 260)
      bgGrad.addColorStop(0, currentTheme.glow)
      bgGrad.addColorStop(1, 'rgba(3, 7, 18, 0)')
      ctx.fillStyle = bgGrad
      ctx.fillRect(0, 0, width, height)

      // 2. Draw 3D Orbiting Data Particles
      particles.forEach((p) => {
        p.angle += p.speed
        p.x = Math.cos(p.angle) * p.radius
        p.z = Math.sin(p.angle) * p.radius

        let pt = rotateX({ x: p.x, y: p.y, z: p.z }, curRotX + Math.sin(time * 0.5) * 0.1)
        pt = rotateY(pt, curRotY + time * 0.3)
        const proj = project(pt, cx, cy)

        if (proj.scale > 0) {
          const alpha = Math.min(Math.max((proj.depth + 250) / 500, 0.15), 0.9)
          ctx.beginPath()
          ctx.arc(proj.x, proj.y, Math.max(1.8 * proj.scale, 0.8), 0, Math.PI * 2)
          ctx.fillStyle = p.color
          ctx.globalAlpha = alpha
          ctx.fill()
        }
      })
      ctx.globalAlpha = 1.0

      // 3. Draw 3D Orbital Rings around the Core
      const ringConfigs = [
        { radius: 130, tiltX: Math.PI / 3, rotSpeed: 0.4, color: '#38bdf8' },
        { radius: 155, tiltX: -Math.PI / 4, rotSpeed: -0.3, color: '#34d399' },
        { radius: 180, tiltX: Math.PI / 6, rotSpeed: 0.25, color: '#a78bfa' },
      ]

      ringConfigs.forEach((ring) => {
        ctx.beginPath()
        const steps = 48
        let first = true
        for (let i = 0; i <= steps; i++) {
          const a = (i / steps) * Math.PI * 2
          let pt: Point3D = { x: Math.cos(a) * ring.radius, y: 0, z: Math.sin(a) * ring.radius }
          pt = rotateX(pt, ring.tiltX)
          pt = rotateY(pt, time * ring.rotSpeed)
          pt = rotateX(pt, curRotX)
          pt = rotateY(pt, curRotY)
          const proj = project(pt, cx, cy)

          if (first) {
            ctx.moveTo(proj.x, proj.y)
            first = false
          } else {
            ctx.lineTo(proj.x, proj.y)
          }
        }
        ctx.strokeStyle = ring.color
        ctx.lineWidth = 1.4
        ctx.globalAlpha = 0.55
        ctx.stroke()
        ctx.globalAlpha = 1.0
      })

      // 4. Draw Central 3D Autonomous Nucleus (Icosahedron)
      const coreScale = 45 + Math.sin(time * 2) * 2.5
      const rotCoreX = curRotX + time * 0.4
      const rotCoreY = curRotY + time * 0.6
      const rotCoreZ = time * 0.2

      const transformedVertices = ICOSA_VERTICES_RAW.map((v) => {
        let p: Point3D = { x: v.x * coreScale, y: v.y * coreScale, z: v.z * coreScale }
        p = rotateX(p, rotCoreX)
        p = rotateY(p, rotCoreY)
        p = rotateZ(p, rotCoreZ)
        return p
      })

      // Sort faces by depth for correct 3D painter's rendering
      const facesWithDepth = ICOSA_FACES.map((faceIndices) => {
        const p1 = transformedVertices[faceIndices[0]]
        const p2 = transformedVertices[faceIndices[1]]
        const p3 = transformedVertices[faceIndices[2]]
        const avgZ = (p1.z + p2.z + p3.z) / 3

        // Calculate normal for dynamic 3D specular shading
        const ax = p2.x - p1.x
        const ay = p2.y - p1.y
        const az = p2.z - p1.z
        const bx = p3.x - p1.x
        const by = p3.y - p1.y
        const bz = p3.z - p1.z
        const nx = ay * bz - az * by
        const ny = az * bx - ax * bz
        const nz = ax * by - ay * bx
        const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1

        // Light vector [0.4, 0.6, 0.7]
        const dot = Math.max((nx * 0.4 + ny * 0.6 + nz * 0.7) / len, 0)

        return { faceIndices, avgZ, dot }
      })

      facesWithDepth.sort((a, b) => a.avgZ - b.avgZ)

      facesWithDepth.forEach(({ faceIndices, dot }) => {
        const [i1, i2, i3] = faceIndices
        const p1 = project(transformedVertices[i1], cx, cy)
        const p2 = project(transformedVertices[i2], cx, cy)
        const p3 = project(transformedVertices[i3], cx, cy)

        // Draw illuminated face
        ctx.beginPath()
        ctx.moveTo(p1.x, p1.y)
        ctx.lineTo(p2.x, p2.y)
        ctx.lineTo(p3.x, p3.y)
        ctx.closePath()

        const baseAlpha = 0.45 + dot * 0.45
        ctx.fillStyle = currentTheme.primary
        ctx.globalAlpha = baseAlpha
        ctx.fill()

        // Draw crisp neon wireframe edge
        ctx.strokeStyle = '#ffffff'
        ctx.lineWidth = 1.2
        ctx.globalAlpha = 0.8
        ctx.stroke()
        ctx.globalAlpha = 1.0
      })

      // 5. Draw 3D Orbiting Module Nodes & Laser Connections
      nodesConfig.forEach((node) => {
        const angle = node.baseAngle + time * node.speed * 0.4
        const nx = Math.cos(angle) * node.orbitR
        const nz = Math.sin(angle) * node.orbitR
        const ny = node.yOffset + Math.sin(time * 2 + node.baseAngle) * 16

        let pt: Point3D = { x: nx, y: ny, z: nz }
        pt = rotateX(pt, curRotX)
        pt = rotateY(pt, curRotY)
        const nodeProj = project(pt, cx, cy)

        // 3D Laser beam from center (0, 0, 0) to node
        const centerProj = project({ x: 0, y: 0, z: 0 }, cx, cy)
        ctx.beginPath()
        ctx.moveTo(centerProj.x, centerProj.y)
        ctx.lineTo(nodeProj.x, nodeProj.y)
        ctx.strokeStyle = node.color
        ctx.lineWidth = 1.2
        ctx.globalAlpha = 0.4
        ctx.stroke()
        ctx.globalAlpha = 1.0

        // Draw 3D Node Cube / Hex
        const nodeSize = 14 * nodeProj.scale
        ctx.save()
        ctx.translate(nodeProj.x, nodeProj.y)
        ctx.rotate(time * 1.5 + node.baseAngle)

        // Node Glow Halo
        ctx.beginPath()
        ctx.arc(0, 0, nodeSize * 1.6, 0, Math.PI * 2)
        ctx.fillStyle = node.color
        ctx.globalAlpha = 0.25
        ctx.fill()

        // Solid Node Box
        ctx.beginPath()
        ctx.rect(-nodeSize / 2, -nodeSize / 2, nodeSize, nodeSize)
        ctx.fillStyle = node.color
        ctx.globalAlpha = 0.9
        ctx.fill()
        ctx.strokeStyle = '#ffffff'
        ctx.lineWidth = 1.5
        ctx.stroke()
        ctx.restore()

        // Node Label Tag
        ctx.font = 'bold 10px monospace'
        ctx.fillStyle = '#ffffff'
        ctx.textAlign = 'center'
        ctx.fillText(node.name, nodeProj.x, nodeProj.y + nodeSize + 14)
      })

      animationFrameId = requestAnimationFrame(render)
    }

    render()

    return () => {
      cancelAnimationFrame(animationFrameId)
      window.removeEventListener('resize', handleResize)
      container.removeEventListener('mousemove', handleMouseMove)
    }
  }, [activeStage])

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[500px] sm:h-[580px] md:h-[640px] rounded-3xl overflow-hidden bg-gradient-to-b from-zinc-950 via-zinc-900/70 to-zinc-950 border border-zinc-800/80 select-none shadow-2xl"
    >
      {/* 3D Canvas Context */}
      <canvas ref={canvasRef} className="w-full h-full block cursor-crosshair" />

      {/* Interactive HUD Overlay */}
      <div className="absolute top-5 left-5 pointer-events-none flex flex-col gap-1.5">
        <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-zinc-900/90 backdrop-blur-md border border-indigo-500/40 shadow-lg text-xs font-mono text-zinc-200">
          <span className="h-2 w-2 rounded-full bg-indigo-400 animate-ping" />
          <span className="text-indigo-400 font-bold">3D CORE ACTIVE:</span>
          <span>60 FPS ISOMORPHIC REAL-TIME</span>
        </div>
        <p className="text-[10px] font-mono text-zinc-400 pl-2">
          HOVER OR MOVE CURSOR TO TILT 3D NEURAL TOPOLOGY
        </p>
      </div>

      {/* Bottom Telemetry HUD */}
      <div className="absolute bottom-5 left-5 right-5 pointer-events-none flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-zinc-950/85 backdrop-blur-md border border-zinc-800 text-[11px] font-mono text-indigo-300">
          <span className="text-zinc-400">STATUS:</span>
          <span className="font-bold text-white">AUTONOMOUS_OPERATING</span>
          <span className="text-zinc-600">•</span>
          <span className="text-emerald-400">100% HARDENED</span>
        </div>

        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-zinc-950/85 backdrop-blur-md border border-zinc-800 text-[11px] font-mono text-zinc-300">
          <span className="h-2 w-2 rounded-full bg-indigo-400" />
          <span>STAGE FOCUS: 0{activeStage + 1} OF 04</span>
        </div>
      </div>
    </div>
  )
}
