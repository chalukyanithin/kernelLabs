import { ArrowRight, Box, Layers, Pause, Play, RotateCcw } from 'lucide-react'
import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useMotionPreferences } from '../../hooks/useMotionPreferences'
import {
  HARDWARE_COMPONENT_LIST,
  HARDWARE_COMPONENTS,
  type HardwareComponentId,
} from './hardwareData'
import { SystemArchitectureFallback } from './SystemArchitectureFallback'

const LazySystemArchitecture3D = lazy(() => import('./SystemArchitecture3D'))

function detectWebGL(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const canvas = document.createElement('canvas')
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl')),
    )
  } catch {
    return false
  }
}

class CanvasErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  render() {
    if (this.state.hasError) return this.props.fallback
    return this.props.children
  }
}

export function SystemArchitectureSection() {
  const { shouldAnimate, animationsEnabled, toggleAnimations } = useMotionPreferences()
  const [selectedId, setSelectedId] = useState<HardwareComponentId>('cpu')
  const [hoveredId, setHoveredId] = useState<HardwareComponentId | null>(null)
  const [exploded, setExploded] = useState(false)
  const [packetsPaused, setPacketsPaused] = useState(false)
  const [resetSignal, setResetSignal] = useState(0)
  const [use2DMode, setUse2DMode] = useState(false)
  const [isVisible, setIsVisible] = useState(true)
  const [webglSupported] = useState(() => detectWebGL())

  const containerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const el = containerRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      ([entry]) => setIsVisible(entry.isIntersecting),
      { threshold: 0.1 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const activeInfo = HARDWARE_COMPONENTS[hoveredId ?? selectedId]
  const show3D = webglSupported && !use2DMode

  return (
    <section
      id="system-architecture"
      ref={containerRef}
      className="mx-auto max-w-[1440px] px-4 py-16 space-y-6"
    >
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div className="space-y-1.5">
          <div className="font-mono text-xs text-[#22C55E]">01 / System Architecture</div>
          <h2 className="text-2xl font-semibold tracking-tight text-[var(--ka-text)]">
            Explore the machine beneath the kernel.
          </h2>
          <p className="max-w-2xl text-sm text-[var(--ka-text-muted)]">
            Rotate, explode, and inspect how CPU cores, cache tiers, virtual memory, and PCIe
            devices connect to Linux kernel subsystems.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {webglSupported && (
            <button
              type="button"
              onClick={() => setExploded((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                exploded
                  ? 'border-[#22C55E]/50 bg-[#22C55E]/10 text-[#22C55E]'
                  : 'border-[var(--ka-border)] bg-[var(--ka-surface)] text-[var(--ka-text-muted)] hover:text-[var(--ka-text)]'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>{exploded ? 'Assembled view' : 'Exploded view'}</span>
            </button>
          )}

          {show3D && (
            <>
              <button
                type="button"
                onClick={() => setPacketsPaused((p) => !p)}
                className="inline-flex items-center gap-1.5 rounded border border-[var(--ka-border)] bg-[var(--ka-surface)] px-2.5 py-1.5 text-xs text-[var(--ka-text-muted)] transition-colors hover:text-[var(--ka-text)]"
              >
                {packetsPaused || !shouldAnimate ? (
                  <Play className="h-3.5 w-3.5" />
                ) : (
                  <Pause className="h-3.5 w-3.5" />
                )}
                <span>{packetsPaused || !shouldAnimate ? 'Resume packets' : 'Pause packets'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setExploded(false)
                  setResetSignal((s) => s + 1)
                }}
                className="inline-flex items-center gap-1.5 rounded border border-[var(--ka-border)] bg-[var(--ka-surface)] px-2.5 py-1.5 text-xs text-[var(--ka-text-muted)] transition-colors hover:text-[var(--ka-text)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset camera</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setUse2DMode((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded border border-[var(--ka-border)] bg-[var(--ka-surface)] px-2.5 py-1.5 text-xs text-[var(--ka-text-muted)] transition-colors hover:text-[var(--ka-text)]"
          >
            <Box className="h-3.5 w-3.5" />
            <span>{show3D ? '2D schematic' : '3D view'}</span>
          </button>

          <button
            type="button"
            onClick={toggleAnimations}
            className="rounded border border-[var(--ka-border)] bg-[var(--ka-surface)] px-2.5 py-1.5 text-xs text-[var(--ka-text-subtle)] transition-colors hover:text-[var(--ka-text)]"
          >
            {animationsEnabled ? 'Motion: On' : 'Motion: Off'}
          </button>
        </div>
      </div>

      {/* Main Split: 3D Viewport + Hardware Inspector */}
      <div className="grid overflow-hidden rounded-md border border-[var(--ka-border)] bg-[var(--ka-surface)] lg:grid-cols-12">
        <div className="relative h-[360px] bg-[#080909] sm:h-[420px] lg:col-span-8 lg:h-[460px]">
          {show3D ? (
            <CanvasErrorBoundary
              fallback={
                <SystemArchitectureFallback
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                  reason="3D WebGL context unavailable; displaying 2D schematic."
                />
              }
            >
              <Suspense
                fallback={
                  <div className="flex h-full items-center justify-center font-mono text-xs text-[#A1A1AA]">
                    Loading 3D system model...
                  </div>
                }
              >
                <LazySystemArchitecture3D
                  selectedId={selectedId}
                  hoveredId={hoveredId}
                  exploded={exploded}
                  shouldAnimate={shouldAnimate && !packetsPaused}
                  isVisible={isVisible}
                  resetSignal={resetSignal}
                  onSelect={setSelectedId}
                  onHover={setHoveredId}
                />
              </Suspense>
            </CanvasErrorBoundary>
          ) : (
            <SystemArchitectureFallback
              selectedId={selectedId}
              onSelect={setSelectedId}
              reason={
                !webglSupported
                  ? 'WebGL not supported in this browser — showing 2D system schematic.'
                  : undefined
              }
            />
          )}

          <div className="pointer-events-none absolute bottom-3 left-3 rounded border border-[#262C28] bg-[#080909]/85 px-2.5 py-1 font-mono text-[10px] text-[#A1A1AA]">
            Conceptual system model — not live hardware telemetry or a physical motherboard schematic
          </div>
        </div>

        {/* Component Inspector */}
        <div className="flex flex-col justify-between border-t border-[var(--ka-border)] p-5 lg:col-span-4 lg:border-l lg:border-t-0">
          <div className="space-y-5">
            {/* Quick Component Selector */}
            <div className="flex flex-wrap gap-1.5">
              {HARDWARE_COMPONENT_LIST.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`rounded border px-2 py-1 font-mono text-[11px] transition-colors ${
                    selectedId === item.id
                      ? 'border-[#22C55E] bg-[#22C55E]/10 text-[#22C55E]'
                      : 'border-[var(--ka-border)] bg-[var(--ka-bg)] text-[var(--ka-text-muted)] hover:text-[var(--ka-text)]'
                  }`}
                >
                  {item.shortCode}
                </button>
              ))}
            </div>

            <div className="space-y-2 border-t border-[var(--ka-border)] pt-4">
              <div className="font-mono text-[11px] text-[#22C55E]">{activeInfo.role}</div>
              <h3 className="text-lg font-semibold text-[var(--ka-text)]">{activeInfo.label}</h3>
              <p className="text-sm leading-relaxed text-[var(--ka-text-muted)]">
                {activeInfo.description}
              </p>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-[var(--ka-text-subtle)]">
                Associated Kernel Topics
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activeInfo.topics.map((topic) => (
                  <span
                    key={topic}
                    className="rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] px-2 py-0.5 font-mono text-[11px] text-[var(--ka-text-muted)]"
                  >
                    {topic}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-6 border-t border-[var(--ka-border)] pt-4">
            <Link
              to={activeInfo.primaryLink.to}
              className="inline-flex w-full items-center justify-between rounded border border-[var(--ka-border-strong)] bg-[var(--ka-surface-elevated)] px-3.5 py-2 text-xs font-medium text-[var(--ka-text)] transition-colors hover:border-[#22C55E]"
            >
              <span>
                {activeInfo.primaryLink.label}
                {activeInfo.primaryLink.isPreview ? ' (Preview)' : ''}
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-[#22C55E]" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
