export const PROBLEM_CATEGORIES = [
  'Process Management',
  'Memory Management',
  'CPU Scheduling',
  'Concurrency',
  'File Systems',
  'Networking',
  'Kernel Programming',
  'Boot and Firmware',
  'Performance Engineering',
  'Hardware Interfaces',
  'System Debugging',
  'eBPF',
] as const

export type ProblemCategory = (typeof PROBLEM_CATEGORIES)[number]

export const DIFFICULTIES = ['Easy', 'Medium', 'Hard'] as const
export type Difficulty = (typeof DIFFICULTIES)[number]

export const CHALLENGE_TYPES = ['Implement', 'Debug', 'Optimize', 'Explore'] as const
export type ChallengeType = (typeof CHALLENGE_TYPES)[number]

export const PROBLEM_STATUSES = ['unattempted', 'in_progress', 'completed'] as const
export type ProblemStatus = (typeof PROBLEM_STATUSES)[number]

export type ProgrammingLanguage = 'c' | 'cpp' | 'rust' | 'shell' | 'makefile'

export interface ProblemFile {
  path: string
  language: ProgrammingLanguage
  content: string
  readOnly?: boolean
}

export interface ProblemExample {
  title: string
  command?: string
  output: string
  explanation?: string
}

export interface ValidationCheck {
  id: string
  label: string
  description: string
  kind: 'stdout' | 'exit_code' | 'proc_state' | 'valgrind' | 'strace' | 'kernel_log' | 'unit_test'
}

export interface EnvironmentRequirements {
  kernelVersion: string
  architecture: 'x86_64' | 'aarch64'
  compiler?: string
  tools: string[]
  privileges: 'unprivileged' | 'cap_sys_admin' | 'root_vm'
  isolation: 'container' | 'microvm'
}

export interface ProblemSolution {
  approach: string
  keyTakeaways: string[]
  referenceFiles: ProblemFile[]
}

export interface Problem {
  id: number
  slug: string
  title: string
  availability?: 'available' | 'preview'
  difficulty: Difficulty
  category: ProblemCategory
  challengeType: ChallengeType
  estimatedMinutes: number
  shortSummary: string
  description: string
  learningObjectives: string[]
  prerequisites: string[]
  expectedBehavior: string[]
  examples: ProblemExample[]
  constraints: string[]
  starterFiles: ProblemFile[]
  hints: string[]
  environment: EnvironmentRequirements
  validationSpec: {
    entrypoint: string
    timeoutMs: number
    checks: ValidationCheck[]
  }
  solution: ProblemSolution
  hasInteractiveVisualization?: 'zombie-process-tree'
  featured?: boolean
}
