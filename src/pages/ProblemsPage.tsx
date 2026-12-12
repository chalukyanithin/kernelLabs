import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ProblemFiltersBar } from '../components/problems/ProblemFiltersBar'
import { ProblemTable } from '../components/problems/ProblemTable'
import { PROBLEMS } from '../data/problems'
import { useProblemProgress } from '../hooks/useProblemProgress'
import { executionService } from '../services/executionService'
import type { ProblemFilterState } from '../types/workspace'
import { DEFAULT_PROBLEM_FILTERS, filterAndSortProblems } from '../utils/problemFilters'

export function ProblemsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { statusMap } = useProblemProgress()

  const [filters, setFilters] = useState<ProblemFilterState>(() => ({
    ...DEFAULT_PROBLEM_FILTERS,
    search: searchParams.get('q') ?? '',
    category: searchParams.get('category') ?? 'all',
  }))

  useEffect(() => {
    const q = searchParams.get('q')
    const category = searchParams.get('category')
    setFilters((prev) => ({
      ...prev,
      search: q ?? prev.search,
      category: category ?? prev.category,
    }))
  }, [searchParams])

  const updateFilters = (next: ProblemFilterState) => {
    setFilters(next)
    const params = new URLSearchParams()
    if (next.search) params.set('q', next.search)
    if (next.category !== 'all') params.set('category', next.category)
    setSearchParams(params, { replace: true })
  }

  const handleSort = (column: ProblemFilterState['sortBy']) => {
    setFilters((prev) => ({
      ...prev,
      sortBy: column,
      sortOrder: prev.sortBy === column && prev.sortOrder === 'asc' ? 'desc' : 'asc',
    }))
  }

  const handleReset = () => {
    setFilters(DEFAULT_PROBLEM_FILTERS)
    setSearchParams({}, { replace: true })
  }

  const visibleProblems = useMemo(
    () => filterAndSortProblems(PROBLEMS, filters, statusMap),
    [filters, statusMap],
  )

  return (
    <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-8">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--ka-text)]">
            Problem Bank
          </h1>
          <p className="mt-1 text-xs text-[var(--ka-text-muted)]">
            Hands-on Linux internals, systems programming, debugging, and kernel challenges.
          </p>
        </div>
        <div className="font-mono text-[11px] text-[var(--ka-text-subtle)]">
          {executionService.isAvailable
            ? 'Local execution backend configured'
            : 'Static preview mode • progress saved locally'}
        </div>
      </div>

      <ProblemFiltersBar
        filters={filters}
        onChange={updateFilters}
        onReset={handleReset}
        totalCount={PROBLEMS.length}
        filteredCount={visibleProblems.length}
      />

      <ProblemTable
        problems={visibleProblems}
        statusMap={statusMap}
        sortBy={filters.sortBy}
        sortOrder={filters.sortOrder}
        onSort={handleSort}
        onResetFilters={handleReset}
      />
    </div>
  )
}
