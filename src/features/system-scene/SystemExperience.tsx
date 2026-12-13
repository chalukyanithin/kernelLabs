import {
  ArrowRight,
  Box,
  Layers,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react'
import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { SystemArchitectureFallback } from '../../components/architecture/SystemArchitectureFallback'
import { useMotionPreferences } from '../../hooks/useMotionPreferences'
import {
  FOCUSABLE_COMPONENTS,
  SYSTEM_COMPONENTS,
  type SystemComponentId,
} from './assets/hardwareData'
import { QUALITY_PRESETS, type QualityPreset } from './performance/qualityPresets'

const LazySystemScene = lazy(() => import('./SystemScene'))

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

class SceneErrorBoundary extends Component<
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

export function SystemExperience() {
  const { shouldAnimate } = useMotionPreferences()
  const [selectedId, setSelectedId] = useState<SystemComponentId>('overview')
  const [hoveredId, setHoveredId] = useState<SystemComponentId | null>(null)
  const [explodeAmount, setExplodeAmount] = useState(0)
  const [quality, setQuality] = useState<QualityPreset>('high')
  const [paused, setPaused] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [use2D, setUse2D] = useState(false)
  const [resetSignal, setResetSignal] = useState(0)
  const [isVisible, setIsVisible] = useState(true)
  const [fpsStats, setFpsStats] = useState<{ fps: number; frameMs: number } | null>(null)
  const [webglSupported] = useState(() => detectWebGL())

  const sectionRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const el = sectionRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      ([entry]) => setIsVisible(entry.isIntersecting),
      { threshold: 0.08 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && fullscreen) setFullscreen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [fullscreen])

  const activeMeta = SYSTEM_COMPONENTS[hoveredId ?? selectedId]
  const selectedMeta = SYSTEM_COMPONENTS[selectedId]
  const preset = QUALITY_PRESETS[quality]
  const show3D = webglSupported && !use2D

  const handleSelectComponent = (id: SystemComponentId) => {
    setSelectedId(id)
    setExplodeAmount(0)
  }

  const fallbackView = (
    <SystemArchitectureFallback
      selectedId={selectedId}
      onSelect={handleSelectComponent}
      reason={!webglSupported ? 'WebGL unavailable — 2D schematic active.' : undefined}
    />
  )

  return (
    <section
      id="system-architecture"
      ref={sectionRef}
      className={
        fullscreen
          ? 'fixed inset-0 z-50 flex flex-col bg-[#080909] p-4'
          : 'mx-auto max-w-[1440px] px-4 py-14 space-y-5'
      }
    >
      {/* Header + Controls */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="space-y-1.5">
          <h2 className="text-2xl font-semibold tracking-[-0.02em] text-[var(--ka-text)]">
            Inspect the hardware architecture
          </h2>
          <p className="max-w-2xl text-sm text-[var(--ka-text-muted)]">
            Select any subsystem to focus the camera, explode internal CPU, GPU, or RAM layers, and
            trace conceptual kernel-to-hardware data paths.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          {show3D && (
            <div
              role="group"
              aria-label="Rendering quality preset"
              className="flex items-center gap-1 border-r border-[var(--ka-border)] pr-3"
            >
              {(['high', 'balanced', 'low'] as const).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setQuality(q)}
                  className={`px-2 py-1 capitalize transition-colors ${
                    quality === q
                      ? 'font-semibold text-[#22C55E]'
                      : 'text-[var(--ka-text-subtle)] hover:text-[var(--ka-text)]'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          {show3D && (
            <>
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                className="inline-flex items-center gap-1.5 text-[var(--ka-text-muted)] transition-colors hover:text-[var(--ka-text)]"
              >
                {paused || !shouldAnimate ? (
                  <Play className="h-3.5 w-3.5" />
                ) : (
                  <Pause className="h-3.5 w-3.5" />
                )}
                <span>{paused || !shouldAnimate ? 'Resume' : 'Pause'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedId('overview')
                  setExplodeAmount(0)
                  setResetSignal((s) => s + 1)
                }}
                className="inline-flex items-center gap-1.5 text-[var(--ka-text-muted)] transition-colors hover:text-[var(--ka-text)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset view</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setUse2D((v) => !v)}
            className="inline-flex items-center gap-1.5 text-[var(--ka-text-muted)] transition-colors hover:text-[var(--ka-text)]"
          >
            <Box className="h-3.5 w-3.5" />
            <span>{show3D ? '2D view' : '3D view'}</span>
          </button>

          <button
            type="button"
            onClick={() => setFullscreen((f) => !f)}
            aria-label={fullscreen ? 'Exit fullscreen' : 'Fullscreen 3D explorer'}
            className="inline-flex items-center gap-1.5 text-[var(--ka-text-muted)] transition-colors hover:text-[var(--ka-text)]"
          >
            {fullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            <span>{fullscreen ? 'Exit' : 'Fullscreen'}</span>
          </button>
        </div>
      </div>

      {/* Main Seamless Stage + Side Inspector */}
      <div
        className={`grid overflow-hidden border border-[var(--ka-border)] bg-[#080909] lg:grid-cols-12 ${
          fullscreen ? 'min-h-0 flex-1 rounded-md' : 'rounded-md'
        }`}
      >
        {/* 3D Canvas Viewport */}
        <div
          className={`relative bg-[#080909] lg:col-span-8 ${
            fullscreen ? 'h-full min-h-[380px]' : 'h-[400px] sm:h-[480px] lg:h-[540px]'
          }`}
        >
          {show3D ? (
            <SceneErrorBoundary fallback={fallbackView}>
              <Suspense
                fallback={
                  <div className="flex h-full items-center justify-center text-xs text-[#A1A1AA]">
                    Initializing 3D hardware scene...
                  </div>
                }
              >
                <LazySystemScene
                  selectedId={selectedId}
                  hoveredId={hoveredId}
                  explodeAmount={explodeAmount}
                  shouldAnimate={shouldAnimate && !paused}
                  isVisible={isVisible}
                  resetSignal={resetSignal}
                  preset={preset}
                  onSelect={handleSelectComponent}
                  onHover={setHoveredId}
                  onFpsSample={(fps, frameMs) => setFpsStats({ fps, frameMs })}
                />
              </Suspense>
            </SceneErrorBoundary>
          ) : (
            fallbackView
          )}

          {/* Unboxed subtle caption & telemetry */}
          <div className="pointer-events-none absolute left-4 top-3 flex items-center gap-3 text-[11px] text-[#71717A]">
            <span>Conceptual system model (not live telemetry)</span>
            {fpsStats && show3D && (
              <span className="font-mono text-[#4ADE80]">
                {fpsStats.fps} FPS · {fpsStats.frameMs}ms
              </span>
            )}
          </div>

          <div className="pointer-events-none absolute bottom-3 left-4 flex flex-wrap items-center gap-4 text-[11px] text-[#A1A1AA]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]" />
              Signal path
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-sm bg-[#aeb5bc]" />
              Aluminum
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-sm bg-[#d9a426]" />
              Gold / Copper
            </span>
          </div>
        </div>

        {/* Inspector & Camera Choreography Panel */}
        <div className="flex flex-col justify-between border-t border-[#262C28] bg-[#101212] p-5 text-[#F5F5F5] lg:col-span-4 lg:border-l lg:border-t-0">
          <div className="space-y-5">
            {/* Clean Tab-style Focus Selector */}
            <div className="flex items-center gap-3 overflow-x-auto border-b border-[#262C28] pb-2.5">
              {FOCUSABLE_COMPONENTS.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelectComponent(id)}
                  className={`shrink-0 text-xs font-medium transition-colors ${
                    selectedId === id
                      ? 'text-[#22C55E]'
                      : 'text-[#71717A] hover:text-[#F5F5F5]'
                  }`}
                >
                  {SYSTEM_COMPONENTS[id].shortCode}
                </button>
              ))}
            </div>

            {/* Interactive Exploded View Slider (CPU, GPU, RAM) */}
            {selectedMeta.explodedSupported && show3D && (
              <div className="space-y-2 border-b border-[#262C28] pb-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#F5F5F5]">
                    <Layers className="h-3.5 w-3.5 text-[#22C55E]" />
                    <span>{selectedMeta.shortCode} Exploded View</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setExplodeAmount((v) => (v > 0.5 ? 0 : 1))}
                    className="text-xs font-medium text-[#22C55E] hover:underline"
                  >
                    {explodeAmount > 0.5 ? 'Assemble' : 'Explode'}
                  </button>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={explodeAmount}
                  onChange={(e) => setExplodeAmount(Number.parseFloat(e.target.value))}
                  aria-label={`${selectedMeta.shortCode} exploded view amount`}
                  className="w-full accent-[#22C55E]"
                />
              </div>
            )}

            {/* Selected Component Details */}
            <div className="space-y-2">
              <div className="text-xs font-medium text-[#22C55E]">{activeMeta.subtitle}</div>
              <h3 className="text-lg font-semibold tracking-tight text-[#F5F5F5]">
                {activeMeta.label}
              </h3>
              <p className="text-sm leading-relaxed text-[#A1A1AA]">{activeMeta.description}</p>
            </div>

            <div className="text-xs text-[#71717A]">{activeMeta.concepts.join(' · ')}</div>
          </div>

          <div className="mt-6 divide-y divide-[#262C28] border-t border-[#262C28] pt-2">
            {activeMeta.links.map((link) => (
              <Link
                key={link.to + link.label}
                to={link.to}
                className="group flex items-center justify-between py-2.5 text-xs font-medium text-[#F5F5F5] transition-colors hover:text-[#22C55E]"
              >
                <span>
                  {link.label}
                  {link.isPreview ? ' (Preview)' : ''}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-[#71717A] group-hover:text-[#22C55E]" />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
