export type ExecutionSessionState = 'unavailable' | 'connecting' | 'ready' | 'closed'

export interface ExecutionSession {
  sessionId: string
  problemSlug: string
  state: ExecutionSessionState
  environmentLabel: string
  createdAt: string
}

export interface ExecutionFilePayload {
  path: string
  content: string
}

export interface RunSourceRequest {
  sessionId: string
  problemSlug: string
  files: ExecutionFilePayload[]
  entrypoint: string
}

export interface ValidationCheckResult {
  checkId: string
  status: 'passed' | 'failed' | 'unavailable'
  message: string
}

export interface ExecutionOutcome {
  available: boolean
  status: 'unavailable' | 'success' | 'compile_error' | 'runtime_error' | 'timeout'
  message: string
  stdout: string
  stderr: string
  exitCode: number | null
  durationMs: number | null
  checkResults?: ValidationCheckResult[]
}

export type TerminalOutputListener = (chunk: string) => void

export interface ExecutionService {
  readonly isAvailable: boolean
  readonly providerName: string
  createSession(problemSlug: string): Promise<ExecutionSession>
  sendTerminalInput(sessionId: string, data: string): Promise<void>
  onTerminalOutput(sessionId: string, listener: TerminalOutputListener): () => void
  runSourceFiles(request: RunSourceRequest): Promise<ExecutionOutcome>
  submitSolution(request: RunSourceRequest): Promise<ExecutionOutcome>
  destroySession(sessionId: string): Promise<void>
}
