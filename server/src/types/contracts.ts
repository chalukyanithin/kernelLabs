export type SessionLifecycleState =
  | 'connecting'
  | 'ready'
  | 'running'
  | 'failed'
  | 'expired'
  | 'terminated'

export type ExecutionStatus =
  | 'completed'
  | 'compile_error'
  | 'runtime_error'
  | 'time_limit_exceeded'
  | 'memory_limit_exceeded'
  | 'output_limit_exceeded'
  | 'session_expired'
  | 'validation_unavailable'
  | 'infrastructure_error'
  | 'internal_error'

export interface SessionLimits {
  memoryMb: number
  cpuCount: number
  pidsLimit: number
  executionTimeoutMs: number
  submissionTotalTimeoutMs: number
}

export interface SessionPublicInfo {
  sessionId: string
  problemSlug: string
  state: SessionLifecycleState
  environmentLabel: string
  createdAt: string
  expiresAt: string
  limits: SessionLimits
}

export interface CreateSessionRequest {
  problemSlug: string
}

export interface CreateSessionResponse {
  session: SessionPublicInfo
  sessionSecret: string
}

export interface SourceFileInput {
  path: string
  content: string
}

export interface RunRequestBody {
  requestId: string
  problemSlug: string
  entrypoint: string
  files: SourceFileInput[]
}

export interface ValidationCheckResult {
  checkId: string
  label: string
  status: 'passed' | 'failed' | 'unavailable'
  expected: string
  actual: string
  message: string
  durationMs: number | null
}

export interface ExecutionResponseBody {
  requestId: string
  sessionId: string
  status: ExecutionStatus
  message: string
  compilerStdout: string
  compilerStderr: string
  stdout: string
  stderr: string
  exitCode: number | null
  durationMs: number | null
  validationPassed?: boolean
  checkResults?: ValidationCheckResult[]
}

export interface ApiErrorBody {
  error: {
    code: string
    message: string
  }
}
