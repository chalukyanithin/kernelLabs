import type { Difficulty, Problem, ProblemStatus } from '../types/problem'
import type { ProblemFilterState } from '../types/workspace'

export const DEFAULT_PROBLEM_FILTERS: ProblemFilterState = {
  search: '',
  category: 'all',
  difficulty: 'all',
  challengeType: 'all',
  availability: 'all',
  status: 'all',
  sortBy: 'id',
  sortOrder: 'asc',
}

const DIFFICULTY_RANK: Record<Difficulty, number> = {
  Easy: 1,
  Medium: 2,
  Hard: 3,
}

export function filterAndSortProblems(
  problems: readonly Problem[],
  filters: ProblemFilterState,
  statusMap: Record<string, ProblemStatus> = {},
): Problem[] {
  const query = filters.search.trim().toLowerCase()

  const filtered = problems.filter((problem) => {
    if (query) {
      const matchesTitle = problem.title.toLowerCase().includes(query)
      const matchesCategory = problem.category.toLowerCase().includes(query)
      const matchesId = String(problem.id) === query || `#${problem.id}` === query
      const matchesSlug = problem.slug.toLowerCase().includes(query)
      if (!matchesTitle && !matchesCategory && !matchesId && !matchesSlug) {
        return false
      }
    }

    if (filters.category !== 'all' && problem.category !== filters.category) {
      return false
    }

    if (filters.difficulty !== 'all' && problem.difficulty !== filters.difficulty) {
      return false
    }

    if (filters.challengeType !== 'all' && problem.challengeType !== filters.challengeType) {
      return false
    }

    if (filters.availability !== 'all') {
      const isAvailable = problem.availability === 'available'
      if (filters.availability === 'available' && !isAvailable) return false
      if (filters.availability === 'preview' && isAvailable) return false
    }

    if (filters.status !== 'all') {
      const status = statusMap[problem.slug] ?? 'unattempted'
      if (status !== filters.status) {
        return false
      }
    }

    return true
  })

  const direction = filters.sortOrder === 'asc' ? 1 : -1

  return [...filtered].sort((a, b) => {
    switch (filters.sortBy) {
      case 'id':
        return (a.id - b.id) * direction
      case 'title':
        return a.title.localeCompare(b.title) * direction
      case 'difficulty':
        return (DIFFICULTY_RANK[a.difficulty] - DIFFICULTY_RANK[b.difficulty]) * direction
      case 'category':
        return a.category.localeCompare(b.category) * direction
    }
  })
}
