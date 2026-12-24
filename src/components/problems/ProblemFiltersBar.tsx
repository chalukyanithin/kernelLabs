import { RotateCcw, Search } from 'lucide-react'
import {
  CHALLENGE_TYPES,
  DIFFICULTIES,
  PROBLEM_CATEGORIES,
  PROBLEM_STATUSES,
} from '../../types/problem'
import type { ProblemFilterState } from '../../types/workspace'

interface ProblemFiltersBarProps {
  filters: ProblemFilterState
  onChange: (next: ProblemFilterState) => void
  onReset: () => void
  totalCount: number
  filteredCount: number
}

export function ProblemFiltersBar({
  filters,
  onChange,
  onReset,
  totalCount,
  filteredCount,
}: ProblemFiltersBarProps) {
  const hasActiveFilters =
    filters.search !== '' ||
    filters.category !== 'all' ||
    filters.difficulty !== 'all' ||
    filters.challengeType !== 'all' ||
    filters.availability !== 'all' ||
    filters.status !== 'all'

  const selectClass =
    'h-8 rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] px-2.5 text-xs text-[var(--ka-text)] focus:border-[var(--ka-accent)] focus:outline-none'

  return (
    <div className="space-y-3 rounded-md border border-[var(--ka-border)] bg-[var(--ka-surface)] p-3">
      {/* Compact Category Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => onChange({ ...filters, category: 'all' })}
          className={`shrink-0 rounded px-2.5 py-1 text-xs transition-colors ${
            filters.category === 'all'
              ? 'bg-[var(--ka-surface-elevated)] font-medium text-[var(--ka-accent)]'
              : 'text-[var(--ka-text-muted)] hover:text-[var(--ka-text)]'
          }`}
        >
          All Subsystems
        </button>
        {PROBLEM_CATEGORIES.map((category) => (
          <button
            key={category}
            type="button"
            onClick={() => onChange({ ...filters, category })}
            className={`shrink-0 rounded px-2.5 py-1 text-xs transition-colors ${
              filters.category === category
                ? 'bg-[var(--ka-surface-elevated)] font-medium text-[var(--ka-accent)]'
                : 'text-[var(--ka-text-muted)] hover:text-[var(--ka-text)]'
            }`}
          >
            {category}
          </button>
        ))}
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ka-text-subtle)]" />
          <input
            type="search"
            value={filters.search}
            onChange={(e) => onChange({ ...filters, search: e.target.value })}
            placeholder="Search by ID, title, or subsystem..."
            aria-label="Filter problems by text"
            className="h-8 w-full rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] pl-8 pr-3 text-xs text-[var(--ka-text)] placeholder:text-[var(--ka-text-subtle)] focus:border-[var(--ka-accent)] focus:outline-none"
          />
        </div>

        <select
          value={filters.difficulty}
          onChange={(e) => onChange({ ...filters, difficulty: e.target.value })}
          aria-label="Filter by difficulty"
          className={selectClass}
        >
          <option value="all">All Difficulties</option>
          {DIFFICULTIES.map((difficulty) => (
            <option key={difficulty} value={difficulty}>
              {difficulty}
            </option>
          ))}
        </select>

        <select
          value={filters.challengeType}
          onChange={(e) => onChange({ ...filters, challengeType: e.target.value })}
          aria-label="Filter by challenge type"
          className={selectClass}
        >
          <option value="all">All Types</option>
          {CHALLENGE_TYPES.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>

        <select
          value={filters.availability}
          onChange={(e) =>
            onChange({
              ...filters,
              availability: e.target.value as ProblemFilterState['availability'],
            })
          }
          aria-label="Filter by execution availability"
          className={selectClass}
        >
          <option value="all">All Execution Modes</option>
          <option value="available">Runnable</option>
          <option value="preview">Preview Only</option>
        </select>

        <select
          value={filters.status}
          onChange={(e) => onChange({ ...filters, status: e.target.value })}
          aria-label="Filter by status"
          className={selectClass}
        >
          <option value="all">All Statuses</option>
          {PROBLEM_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status === 'unattempted'
                ? 'Unattempted'
                : status === 'in_progress'
                  ? 'In Progress'
                  : 'Completed'}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ka-text-subtle)]">
        <span>
          Showing <span className="font-mono text-[var(--ka-text)]">{filteredCount}</span> of{' '}
          <span className="font-mono">{totalCount}</span> challenges
        </span>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded border border-[var(--ka-border)] bg-[var(--ka-surface-elevated)] px-2.5 py-1 text-xs text-[var(--ka-text)] transition-colors hover:border-[var(--ka-border-strong)]"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset</span>
          </button>
        )}
      </div>
    </div>
  )
}
