import type { Problem } from '../../types/problem'
import { PROBLEMS_PART_1 } from './part1'
import { PROBLEMS_PART_2 } from './part2'
import { PROBLEMS_PART_3 } from './part3'

export const PROBLEMS: Problem[] = [
  ...PROBLEMS_PART_1,
  ...PROBLEMS_PART_2,
  ...PROBLEMS_PART_3,
]

export function getProblemBySlug(slug: string): Problem | undefined {
  return PROBLEMS.find((problem) => problem.slug === slug)
}
