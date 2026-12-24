import { Problem1Validator } from './problem1Validator.js'
import { Problem2Validator } from './problem2Validator.js'
import { Problem3Validator } from './problem3Validator.js'
import { SwapIntsValidator } from './swapIntsValidator.js'
import type { ProblemValidator } from './validatorTypes.js'

const VALIDATORS = new Map<string, ProblemValidator>([
  ['your-first-system-call', new Problem1Validator()],
  ['create-a-child-process', new Problem2Validator()],
  ['the-zombie-process', new Problem3Validator()],
  ['c-pointer-swap', new SwapIntsValidator()],
])

export function isSupportedProblem(slug: string): boolean {
  return VALIDATORS.has(slug)
}

export function getValidator(slug: string): ProblemValidator | undefined {
  return VALIDATORS.get(slug)
}
