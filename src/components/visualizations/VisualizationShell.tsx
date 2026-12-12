import { Pause, Play, RotateCcw, SkipBack, SkipForward } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import type { PlaybackSpeed } from '../../types/visualization'

interface VisualizationShellProps {
  title: string
  subtitle?: string
  disclaimer?: string
  stepIndex: number
  totalSteps: number
  isPlaying: boolean
  speed: PlaybackSpeed
  onStepChange: (nextIndex: number) => void
  onTogglePlay: () => void
  onReset: () => void
  onSpeedChange: (speed: PlaybackSpeed) => void
  children: ReactNode
}

const SPEEDS: PlaybackSpeed[] = [0.5, 1, 2]

export function VisualizationShell({
  title,
  subtitle,
  disclaimer = 'Educational simulation — not live system telemetry',
  stepIndex,
  totalSteps,
  isPlaying,
  speed,
  onStepChange,
  onTogglePlay,
  onReset,
  onSpeedChange,
  children,
}: VisualizationShellProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if ((e.target as HTMLElement | null)?.closest('.monaco-editor')) return
      if ((e.target as HTMLElement | null)?.closest('.xterm')) return

      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        onStepChange(Math.max(0, stepIndex - 1))
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        onStepChange(Math.min(totalSteps - 1, stepIndex + 1))
      } else if (e.key === ' ') {
        const containerFocused = (e.target as HTMLElement | null)?.closest('[data-viz-shell]')
        if (containerFocused) {
          e.preventDefault()
          onTogglePlay()
        }
      } else if (e.key === 'r' || e.key === 'R') {
        const containerFocused = (e.target as HTMLElement | null)?.closest('[data-viz-shell]')
        if (containerFocused) {
          e.preventDefault()
          onReset()
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [stepIndex, totalSteps, onStepChange, onTogglePlay, onReset])

  return (
    <div
      data-viz-shell
      tabIndex={0}
      aria-label={`${title} interactive simulation`}
      className="flex h-full flex-col overflow-y-auto bg-[var(--ka-bg)] p-3 space-y-3 focus:outline-none"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--ka-border)] bg-[var(--ka-surface)] px-3 py-2">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[var(--ka-text)]">{title}</span>
            <span className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-500">
              {disclaimer}
            </span>
          </div>
          {subtitle && (
            <div className="font-mono text-[11px] text-[var(--ka-text-muted)]">{subtitle}</div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="mr-1 flex items-center rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] p-0.5">
            {SPEEDS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onSpeedChange(s)}
                aria-label={`Set playback speed to ${s}x`}
                className={`rounded px-1.5 py-0.5 font-mono text-[10px] transition-colors ${
                  speed === s
                    ? 'bg-[var(--ka-surface-elevated)] font-semibold text-[var(--ka-accent)]'
                    : 'text-[var(--ka-text-subtle)] hover:text-[var(--ka-text)]'
                }`}
              >
                {s}x
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onStepChange(Math.max(0, stepIndex - 1))}
            disabled={stepIndex === 0}
            aria-label="Previous step"
            title="Previous step (Left Arrow)"
            className="rounded border border-[var(--ka-border)] bg-[var(--ka-surface-elevated)] p-1.5 text-[var(--ka-text)] transition-colors hover:border-[var(--ka-border-strong)] disabled:opacity-40"
          >
            <SkipBack className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause simulation' : 'Play simulation'}
            title="Play/Pause (Space)"
            className="inline-flex items-center gap-1 rounded border border-[var(--ka-accent)]/40 bg-[var(--ka-accent-muted)] px-2.5 py-1 text-xs font-medium text-[var(--ka-accent)] transition-colors hover:bg-[var(--ka-accent)]/20"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>

          <button
            type="button"
            onClick={() => onStepChange(Math.min(totalSteps - 1, stepIndex + 1))}
            disabled={stepIndex >= totalSteps - 1}
            aria-label="Next step"
            title="Next step (Right Arrow)"
            className="rounded border border-[var(--ka-border)] bg-[var(--ka-surface-elevated)] p-1.5 text-[var(--ka-text)] transition-colors hover:border-[var(--ka-border-strong)] disabled:opacity-40"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onReset}
            aria-label="Reset simulation"
            title="Reset (R)"
            className="rounded border border-[var(--ka-border)] bg-[var(--ka-surface-elevated)] p-1.5 text-[var(--ka-text-muted)] transition-colors hover:text-[var(--ka-text)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {children}
    </div>
  )
}
