import { CheckCircle2, Circle, Clock } from 'lucide-react'
import type { ChallengeType, Difficulty, ProblemStatus } from '../../types/problem'

export function DifficultyBadge({ difficulty }: { difficulty: Difficulty }) {
  const dotColor: Record<Difficulty, string> = {
    Easy: 'bg-[var(--ka-accent)]',
    Medium: 'bg-[var(--ka-warning)]',
    Hard: 'bg-[var(--ka-danger)]',
  }
  const textColor: Record<Difficulty, string> = {
    Easy: 'text-[var(--ka-accent-hi)]',
    Medium: 'text-[var(--ka-warning)]',
    Hard: 'text-[var(--ka-danger)]',
  }

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${textColor[difficulty]}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dotColor[difficulty]}`} />
      <span>{difficulty}</span>
    </span>
  )
}

export function ChallengeTypeBadge({ type }: { type: ChallengeType }) {
  return <span className="text-xs text-[var(--ka-text-muted)]">{type}</span>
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
    <span className="text-[11px] font-medium text-[var(--ka-text-subtle)]">({label})</span>
  )
}
