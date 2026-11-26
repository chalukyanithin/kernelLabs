export type ExecutionSessionState =
  | 'disconnected'
  | 'connecting'
  | 'ready'
  | 'running'
  | 'failed'
  | 'expired'
  | 'terminated'
  | 'unavailable'

export interface ExecutionSession {
  sessionId: string
  problemSlug: string
  state: ExecutionSessionState
  environmentLabel: string
  createdAt: string
  expiresAt?: string
  limits?: {
    memoryMb: number
    cpuCount: number
    pidsLimit: number
    executionTimeoutMs: number
  }
}

export interface ExecutionFilePayload {
  path: string
  content: string
}

export interface RunSourceRequest {
  requestId: string
  sessionId: string
  problemSlug: string
  files: ExecutionFilePayload[]
  entrypoint: string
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

export type ExecutionStatus =
  | 'unavailable'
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

export interface ExecutionOutcome {
  available: boolean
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

export type TerminalOutputListener = (chunk: string) => void
export type TerminalStatusListener = (state: ExecutionSessionState, detail?: string) => void

export interface ExecutionService {
  readonly isAvailable: boolean
  readonly providerName: string
  createSession(problemSlug: string): Promise<ExecutionSession>
  getSessionStatus(sessionId: string): Promise<ExecutionSession>
  sendTerminalInput(sessionId: string, data: string): Promise<void>
  resizeTerminal(sessionId: string, cols: number, rows: number): Promise<void>
  onTerminalOutput(sessionId: string, listener: TerminalOutputListener): () => void
  onTerminalStatus?(sessionId: string, listener: TerminalStatusListener): () => void
  runSourceFiles(request: RunSourceRequest): Promise<ExecutionOutcome>
  submitSolution(request: RunSourceRequest): Promise<ExecutionOutcome>
  destroySession(sessionId: string): Promise<void>
}
