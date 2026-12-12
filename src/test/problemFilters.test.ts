import { describe, expect, it } from 'vitest'
import { PROBLEMS } from '../data/problems'
import { UnavailableExecutionService } from '../services/unavailableExecutionService'
import { DEFAULT_PROBLEM_FILTERS, filterAndSortProblems } from '../utils/problemFilters'

describe('filterAndSortProblems', () => {
  it('returns all 15 seed problems with default filters', () => {
    const result = filterAndSortProblems(PROBLEMS, DEFAULT_PROBLEM_FILTERS)
    expect(result).toHaveLength(15)
    expect(result[0].id).toBe(1)
    expect(result[14].id).toBe(15)
  })

  it('filters by search query matching title, id, or slug', () => {
    const byTitle = filterAndSortProblems(PROBLEMS, {
      ...DEFAULT_PROBLEM_FILTERS,
      search: 'zombie',
    })
    expect(byTitle).toHaveLength(1)
    expect(byTitle[0].slug).toBe('the-zombie-process')

    const byId = filterAndSortProblems(PROBLEMS, {
      ...DEFAULT_PROBLEM_FILTERS,
      search: '#15',
    })
    expect(byId).toHaveLength(1)
    expect(byId[0].slug).toBe('your-first-kernel-module')
  })

  it('filters by category, difficulty, challengeType, and status', () => {
    const result = filterAndSortProblems(
      PROBLEMS,
      {
        ...DEFAULT_PROBLEM_FILTERS,
        category: 'Process Management',
        difficulty: 'Medium',
        challengeType: 'Debug',
        status: 'in_progress',
      },
      { 'the-zombie-process': 'in_progress' },
    )
    expect(result).toHaveLength(1)
    expect(result[0].slug).toBe('the-zombie-process')
  })

  it('filters by availability (available vs preview)', () => {
    const runnable = filterAndSortProblems(PROBLEMS, {
      ...DEFAULT_PROBLEM_FILTERS,
      availability: 'available',
    })
    expect(runnable).toHaveLength(3)

    const preview = filterAndSortProblems(PROBLEMS, {
      ...DEFAULT_PROBLEM_FILTERS,
      availability: 'preview',
    })
    expect(preview).toHaveLength(12)
  })

  it('sorts by difficulty ascending and descending', () => {
    const asc = filterAndSortProblems(PROBLEMS, {
      ...DEFAULT_PROBLEM_FILTERS,
      sortBy: 'difficulty',
      sortOrder: 'asc',
    })
    expect(asc[0].difficulty).toBe('Easy')
    expect(asc[asc.length - 1].difficulty).toBe('Hard')

    const desc = filterAndSortProblems(PROBLEMS, {
      ...DEFAULT_PROBLEM_FILTERS,
      sortBy: 'difficulty',
      sortOrder: 'desc',
    })
    expect(desc[0].difficulty).toBe('Hard')
    expect(desc[desc.length - 1].difficulty).toBe('Easy')
  })
})

describe('UnavailableExecutionService', () => {
  it('explicitly reports unavailable execution without fabricating success', async () => {
    const svc = new UnavailableExecutionService()
    expect(svc.isAvailable).toBe(false)

    const runOutcome = await svc.runSourceFiles({
      requestId: 'req-1',
      sessionId: 'preview-the-zombie-process',
      problemSlug: 'the-zombie-process',
      entrypoint: 'zombie.c',
      files: [{ path: 'zombie.c', content: 'int main(void){return 0;}' }],
    })
    expect(runOutcome.available).toBe(false)
    expect(runOutcome.status).toBe('unavailable')
    expect(runOutcome.message).toContain('not connected')
  })
})
