import { CheckCircle2, Circle, Clock } from 'lucide-react'
import type { ChallengeType, Difficulty, ProblemStatus } from '../../types/problem'

export function DifficultyBadge({ difficulty }: { difficulty: Difficulty }) {
  const styles: Record<Difficulty, string> = {
    Easy: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-500',
    Medium: 'border-amber-500/30 bg-amber-500/10 text-amber-500',
    Hard: 'border-rose-500/30 bg-rose-500/10 text-rose-500',
  }

  return (
    <span
      className={`inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[11px] font-medium ${styles[difficulty]}`}
    >
      {difficulty}
    </span>
  )
}

export function ChallengeTypeBadge({ type }: { type: ChallengeType }) {
  return (
    <span className="inline-flex items-center rounded border border-[var(--ka-border)] bg-[var(--ka-surface-elevated)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--ka-text-muted)]">
      {type}
    </span>
  )
}

export function StatusIndicator({ status }: { status: ProblemStatus }) {
  if (status === 'completed') {
    return (
      <span className="inline-flex items-center gap-1 text-emerald-500" title="Completed">
        <CheckCircle2 className="h-4 w-4" aria-label="Completed" />
      </span>
    )
  }
  if (status === 'in_progress') {
    return (
      <span className="inline-flex items-center gap-1 text-amber-500" title="In progress (local draft)">
        <Clock className="h-4 w-4" aria-label="In progress" />
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 text-[var(--ka-text-subtle)]" title="Unattempted">
      <Circle className="h-4 w-4" aria-label="Unattempted" />
    </span>
  )
}

export function FutureBadge({ label = 'Planned' }: { label?: string }) {
  return (
    <span className="inline-flex items-center rounded border border-[var(--ka-border-strong)] bg-[var(--ka-surface-subtle)] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[var(--ka-text-muted)]">
      {label}
    </span>
  )
}
