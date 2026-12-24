import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Problem, ProblemStatus } from '../../types/problem'
import type { ProblemFilterState } from '../../types/workspace'
import { DifficultyBadge, StatusIndicator } from '../common/Badges'

interface ProblemTableProps {
  problems: Problem[]
  statusMap: Record<string, ProblemStatus>
  sortBy: ProblemFilterState['sortBy']
  sortOrder: ProblemFilterState['sortOrder']
  onSort: (column: ProblemFilterState['sortBy']) => void
  onResetFilters: () => void
}

export function ProblemTable({
  problems,
  statusMap,
  sortBy,
  sortOrder,
  onSort,
  onResetFilters,
}: ProblemTableProps) {
  const renderSortIcon = (column: ProblemFilterState['sortBy']) => {
    if (sortBy !== column) {
      return <ArrowUpDown className="h-3 w-3 text-[var(--ka-text-subtle)]" />
    }
    return sortOrder === 'asc' ? (
      <ArrowUp className="h-3 w-3 text-[var(--ka-accent)]" />
    ) : (
      <ArrowDown className="h-3 w-3 text-[var(--ka-accent)]" />
    )
  }

  if (problems.length === 0) {
    return (
      <div className="rounded-md border border-[var(--ka-border)] bg-[var(--ka-surface)] p-10 text-center">
        <p className="text-sm font-medium text-[var(--ka-text)]">No matching challenges found</p>
        <p className="mt-1 text-xs text-[var(--ka-text-muted)]">
          Adjust your search query or clear active subsystem, difficulty, or availability filters.
        </p>
        <button
          type="button"
          onClick={onResetFilters}
          className="mt-4 rounded border border-[var(--ka-border-strong)] bg-[var(--ka-surface-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--ka-text)] hover:border-[var(--ka-accent)]"
        >
          Reset all filters
        </button>
      </div>
    )
  }

  return (
    <div className="overflow-x-auto rounded-md border border-[var(--ka-border)] bg-[var(--ka-surface)]">
      <table className="w-full border-collapse text-left text-xs">
        <thead>
          <tr className="border-b border-[var(--ka-border)] bg-[var(--ka-surface-elevated)] text-[11px] font-medium text-[var(--ka-text-subtle)]">
            <th className="w-14 px-3 py-2.5">
              <button
                type="button"
                onClick={() => onSort('id')}
                className="inline-flex items-center gap-1 hover:text-[var(--ka-text)]"
              >
                <span>ID</span>
                {renderSortIcon('id')}
              </button>
            </th>
            <th className="w-14 px-3 py-2.5">Status</th>
            <th className="px-3 py-2.5">
              <button
                type="button"
                onClick={() => onSort('title')}
                className="inline-flex items-center gap-1 hover:text-[var(--ka-text)]"
              >
                <span>Title</span>
                {renderSortIcon('title')}
              </button>
            </th>
            <th className="px-3 py-2.5">
              <button
                type="button"
                onClick={() => onSort('category')}
                className="inline-flex items-center gap-1 hover:text-[var(--ka-text)]"
              >
                <span>Subsystem</span>
                {renderSortIcon('category')}
              </button>
            </th>
            <th className="w-24 px-3 py-2.5">
              <button
                type="button"
                onClick={() => onSort('difficulty')}
                className="inline-flex items-center gap-1 hover:text-[var(--ka-text)]"
              >
                <span>Difficulty</span>
                {renderSortIcon('difficulty')}
              </button>
            </th>
            <th className="w-24 px-3 py-2.5">Type</th>
            <th className="w-24 px-3 py-2.5">Execution</th>
            <th className="w-20 px-3 py-2.5 text-right">Est.</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--ka-border)]">
          {problems.map((problem) => {
            const status = statusMap[problem.slug] ?? 'unattempted'
            const isRunnable = problem.availability === 'available'
            return (
              <tr
                key={problem.slug}
                className="transition-colors hover:bg-[var(--ka-surface-elevated)]/60"
              >
                <td className="px-3 py-2.5 font-mono text-[var(--ka-text-subtle)]">
                  {problem.id}
                </td>
                <td className="px-3 py-2.5">
                  <StatusIndicator status={status} />
                </td>
                <td className="px-3 py-2.5">
                  <Link
                    to={`/problems/${problem.slug}`}
                    className="font-medium text-[var(--ka-text)] transition-colors hover:text-[var(--ka-accent)]"
                  >
                    {problem.title}
                  </Link>
                  {problem.hasInteractiveVisualization && (
                    <span className="ml-2 text-[11px] text-[var(--ka-accent)]">• Interactive Sim</span>
                  )}
                </td>
                <td className="px-3 py-2.5 text-[var(--ka-text-muted)]">{problem.category}</td>
                <td className="px-3 py-2.5">
                  <DifficultyBadge difficulty={problem.difficulty} />
                </td>
                <td className="px-3 py-2.5 text-[var(--ka-text-muted)]">
                  {problem.challengeType}
                </td>
                <td className="px-3 py-2.5 font-mono text-[11px]">
                  {isRunnable ? (
                    <span className="text-[var(--ka-accent)]">Runnable</span>
                  ) : (
                    <span className="text-[var(--ka-text-subtle)]">Preview</span>
                  )}
                </td>
                <td className="px-3 py-2.5 text-right font-mono text-[11px] text-[var(--ka-text-subtle)]">
                  {problem.estimatedMinutes}m
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
