'use client'

import React, { useEffect, useRef, useState } from 'react'

interface ProcessPipeline3DProps {
  currentStep: number
  onStepSelect: (step: number) => void
}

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

function project(p: Point3D, cx: number, cy: number, fov = 480) {
  const depth = p.z + 550
  const scale = fov / Math.max(depth, 100)
  return {
    x: cx + p.x * scale,
    y: cy + p.y * scale,
    scale,
    depth: p.z,
  }
}

export default function ProcessPipeline3D({ currentStep, onStepSelect }: ProcessPipeline3DProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [hoveredStation, setHoveredStation] = useState<number | null>(null)

  useEffect(() => {
    const container = containerRef.current
    const canvas = canvasRef.current
    if (!container || !canvas) return

    const ctx = canvas.getContext('2d', { alpha: true })
    if (!ctx) return

    let animationFrameId: number
    let width = (canvas.width = container.clientWidth || 800)
    let height = (canvas.height = container.clientHeight || 460)

    const handleResize = () => {
      if (!container || !canvas) return
      width = canvas.width = container.clientWidth || 800
      height = canvas.height = container.clientHeight || 460
    }
    window.addEventListener('resize', handleResize)

    // Camera rotation & dragging
    let isDragging = false
    let prevMouseX = 0
    let curRotY = 0
    let curRotX = 0.22 // slight downward perspective angle

    const handleMouseDown = (e: MouseEvent) => {
      isDragging = true
      prevMouseX = e.clientX
    }
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging) return
      const deltaX = e.clientX - prevMouseX
      curRotY += deltaX * 0.006
      prevMouseX = e.clientX
    }
    const handleMouseUp = () => {
      isDragging = false
    }

    canvas.addEventListener('mousedown', handleMouseDown)
    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('mouseup', handleMouseUp)

    // 4 Stations Coordinates along 3D Pipeline matching application theme
    const stations = [
      { id: 0, x: -280, y: 0, z: 0, title: 'Document Ingestion', color: '#6366f1', icon: 'DOC' },
      { id: 1, x: -95, y: 0, z: 0, title: 'Neural Extraction', color: '#a855f7', icon: 'OCR' },
      { id: 2, x: 95, y: 0, z: 0, title: 'AI Reconciler', color: '#10b981', icon: 'RECON' },
      { id: 3, x: 280, y: 0, z: 0, title: '48H Defense & Settle', color: '#f59e0b', icon: 'SETTLE' },
    ]

    // Flowing data stream particles
    const particleCount = 70
    const streamProgress = Array.from({ length: particleCount }, (_, i) => i / particleCount)

    // Current animated position of the 3D Data Packet
    let packetCurrentX = stations[currentStep].x

    // Interactive Click on Station Check
    let projectedStationBounds: { id: number; x: number; y: number; radius: number }[] = []

    const handleCanvasClick = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect()
      const clickX = e.clientX - rect.left
      const clickY = e.clientY - rect.top

      for (const stg of projectedStationBounds) {
        const dist = Math.hypot(clickX - stg.x, clickY - stg.y)
        if (dist <= stg.radius + 15) {
          onStepSelect(stg.id)
          return
        }
      }
    }
    canvas.addEventListener('click', handleCanvasClick)

    let time = 0

    const render = () => {
      time += 0.02
      ctx.clearRect(0, 0, width, height)

      const cx = width / 2
      const cy = height / 2 + 15

      // 1. Perspective Floor Grid matching zinc-800
      ctx.strokeStyle = '#27272a'
      ctx.lineWidth = 1
      ctx.globalAlpha = 0.6
      const gridZStart = -160
      const gridZEnd = 160
      const gridXStart = -360
      const gridXEnd = 360
      const gridStep = 45

      for (let x = gridXStart; x <= gridXEnd; x += gridStep) {
        let p1 = rotateX({ x, y: 70, z: gridZStart }, curRotX)
        p1 = rotateY(p1, curRotY)
        const pr1 = project(p1, cx, cy)

        let p2 = rotateX({ x, y: 70, z: gridZEnd }, curRotX)
        p2 = rotateY(p2, curRotY)
        const pr2 = project(p2, cx, cy)

        ctx.beginPath()
        ctx.moveTo(pr1.x, pr1.y)
        ctx.lineTo(pr2.x, pr2.y)
        ctx.stroke()
      }

      for (let z = gridZStart; z <= gridZEnd; z += gridStep) {
        let p1 = rotateX({ x: gridXStart, y: 70, z }, curRotX)
        p1 = rotateY(p1, curRotY)
        const pr1 = project(p1, cx, cy)

        let p2 = rotateX({ x: gridXEnd, y: 70, z }, curRotX)
        p2 = rotateY(p2, curRotY)
        const pr2 = project(p2, cx, cy)

        ctx.beginPath()
        ctx.moveTo(pr1.x, pr1.y)
        ctx.lineTo(pr2.x, pr2.y)
        ctx.stroke()
      }
      ctx.globalAlpha = 1.0

      // 2. Glowing Pipeline Laser Backbone
      ctx.beginPath()
      stations.forEach((stg, i) => {
        let pt = rotateX({ x: stg.x, y: stg.y, z: stg.z }, curRotX)
        pt = rotateY(pt, curRotY)
        const pr = project(pt, cx, cy)
        if (i === 0) ctx.moveTo(pr.x, pr.y)
        else ctx.lineTo(pr.x, pr.y)
      })
      ctx.strokeStyle = '#38bdf8'
      ctx.lineWidth = 3.5
      ctx.globalAlpha = 0.7
      ctx.stroke()
      ctx.globalAlpha = 1.0

      // 3. Flowing Stream Particles
      streamProgress.forEach((prog, i) => {
        streamProgress[i] = (prog + 0.006) % 1.0
        const pX = -280 + streamProgress[i] * 560
        const pY = Math.sin(streamProgress[i] * Math.PI * 6 + time * 2) * 8
        const pZ = Math.cos(streamProgress[i] * Math.PI * 4) * 10

        let pt = rotateX({ x: pX, y: pY, z: pZ }, curRotX)
        pt = rotateY(pt, curRotY)
        const pr = project(pt, cx, cy)

        ctx.beginPath()
        ctx.arc(pr.x, pr.y, Math.max(2.2 * pr.scale, 0.8), 0, Math.PI * 2)
        ctx.fillStyle = i % 2 === 0 ? '#38bdf8' : '#34d399'
        ctx.globalAlpha = 0.85
        ctx.fill()
      })
      ctx.globalAlpha = 1.0

      // 4. Draw Stations
      projectedStationBounds = []

      stations.forEach((stg) => {
        const isCurrent = stg.id === currentStep
        const floatY = stg.y + Math.sin(time * 2 + stg.id) * 8

        let pt = rotateX({ x: stg.x, y: floatY, z: stg.z }, curRotX)
        pt = rotateY(pt, curRotY)
        const pr = project(pt, cx, cy)

        const baseRadius = 26 * pr.scale
        projectedStationBounds.push({ id: stg.id, x: pr.x, y: pr.y, radius: baseRadius })

        // Outer Aura Pulse
        const auraR = baseRadius * (isCurrent ? 1.6 + Math.sin(time * 3) * 0.15 : 1.25)
        ctx.beginPath()
        ctx.arc(pr.x, pr.y, auraR, 0, Math.PI * 2)
        ctx.fillStyle = stg.color
        ctx.globalAlpha = isCurrent ? 0.25 : 0.1
        ctx.fill()

        // 3D Station Cube Face Projection
        const s = baseRadius * 1.1
        ctx.save()
        ctx.translate(pr.x, pr.y)
        ctx.rotate(time * (isCurrent ? 0.8 : 0.2) + stg.id)

        // Station Core Box
        ctx.beginPath()
        ctx.roundRect(-s / 2, -s / 2, s, s, 6)
        ctx.fillStyle = isCurrent ? stg.color : stg.id < currentStep ? '#059669' : '#1e293b'
        ctx.globalAlpha = 0.95
        ctx.fill()
        ctx.strokeStyle = '#ffffff'
        ctx.lineWidth = isCurrent ? 2 : 1
        ctx.stroke()
        ctx.restore()

        // Station Number / Stage Badge
        ctx.font = 'bold 12px monospace'
        ctx.fillStyle = '#ffffff'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(`0${stg.id + 1}`, pr.x, pr.y)

        // Station Title in 3D Space
        ctx.font = isCurrent ? 'bold 11px sans-serif' : '10px sans-serif'
        ctx.fillStyle = isCurrent ? '#ffffff' : '#94a3b8'
        ctx.textAlign = 'center'
        ctx.fillText(stg.title, pr.x, pr.y + baseRadius + 18)

        // Status pill
        ctx.font = 'bold 9px monospace'
        ctx.fillStyle = isCurrent ? stg.color : stg.id < currentStep ? '#34d399' : '#64748b'
        ctx.fillText(isCurrent ? 'ACTIVE PROCESSING' : stg.id < currentStep ? 'VERIFIED' : 'PENDING', pr.x, pr.y + baseRadius + 30)
      })

      // 5. Draw Animated 3D Traveling Data Packet
      const targetPacketX = stations[currentStep].x
      packetCurrentX += (targetPacketX - packetCurrentX) * 0.08
      const packetFloatY = Math.sin(time * 4) * 10

      let pPt = rotateX({ x: packetCurrentX, y: packetFloatY, z: 0 }, curRotX)
      pPt = rotateY(pPt, curRotY)
      const pPr = project(pPt, cx, cy)

      // Packet Glow Flare
      const flareR = 18 * pPr.scale
      ctx.beginPath()
      ctx.arc(pPr.x, pPr.y, flareR * 1.5, 0, Math.PI * 2)
      ctx.fillStyle = '#38bdf8'
      ctx.globalAlpha = 0.35
      ctx.fill()

      // Packet Crystal Diamond
      ctx.save()
      ctx.translate(pPr.x, pPr.y)
      ctx.rotate(time * 3)
      ctx.beginPath()
      ctx.moveTo(0, -flareR)
      ctx.lineTo(flareR, 0)
      ctx.lineTo(0, flareR)
      ctx.lineTo(-flareR, 0)
      ctx.closePath()
      ctx.fillStyle = '#38bdf8'
      ctx.globalAlpha = 1.0
      ctx.fill()
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.restore()

      animationFrameId = requestAnimationFrame(render)
    }

    render()

    return () => {
      cancelAnimationFrame(animationFrameId)
      window.removeEventListener('resize', handleResize)
      canvas.removeEventListener('click', handleCanvasClick)
      canvas.removeEventListener('mousedown', handleMouseDown)
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseup', handleMouseUp)
    }
  }, [currentStep, onStepSelect])

  const stageNames = [
    '01. INGESTION VORTEX',
    '02. NEURAL EXTRACTION',
    '03. AI MULTI-RECONCILER',
    '04. SETTLEMENT & 48H DEFENSE',
  ]

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[420px] md:h-[480px] rounded-3xl overflow-hidden border border-zinc-800/90 bg-gradient-to-b from-zinc-950 via-zinc-900/60 to-zinc-950 select-none shadow-2xl"
    >
      {/* 3D Canvas Context */}
      <canvas ref={canvasRef} className="w-full h-full block cursor-grab active:cursor-grabbing" />

      {/* Floating Interactive Controls Over Canvas */}
      <div className="absolute top-4 left-4 right-4 flex items-center justify-between pointer-events-none">
        <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-zinc-900/90 border border-indigo-500/40 backdrop-blur-md text-xs font-mono text-zinc-200">
          <span className="h-2 w-2 rounded-full bg-indigo-400 animate-ping" />
          <span className="text-indigo-400 font-bold">{stageNames[currentStep]}</span>
        </div>
        <div className="text-[11px] font-mono text-zinc-400 bg-zinc-900/80 px-3 py-1 rounded-full border border-zinc-800 backdrop-blur-md hidden sm:block">
          CLICK ANY 3D STATION • DRAG TO ROTATE 3D PERSPECTIVE
        </div>
      </div>

      {/* Bottom Stage Progress Quick Ticker */}
      <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between pointer-events-none">
        <div className="flex items-center gap-1.5 font-mono text-[11px] text-zinc-400">
          <span>PACKET VELOCITY:</span>
          <span className="text-indigo-400 font-bold">180ms</span>
          <span>•</span>
          <span>VARIANCE:</span>
          <span className="text-emerald-400 font-bold">$0.00</span>
        </div>
        <div className="text-[11px] font-mono text-zinc-500">
          AUTONOMOUS STREAMING ACTIVE
        </div>
      </div>
    </div>
  )
}
