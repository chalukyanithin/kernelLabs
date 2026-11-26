import type {
  ExecutionOutcome,
  ExecutionService,
  ExecutionSession,
  RunSourceRequest,
  TerminalOutputListener,
} from '../types/execution'

const UNAVAILABLE_MESSAGE =
  'Linux execution service is not connected in this deployment. Configure VITE_EXECUTION_API_URL for local Docker execution.'

export class UnavailableExecutionService implements ExecutionService {
  readonly isAvailable = false
  readonly providerName = 'UnavailableExecutionAdapter (Frontend Preview)'

  async createSession(problemSlug: string): Promise<ExecutionSession> {
    return {
      sessionId: `preview-${problemSlug}`,
      problemSlug,
      state: 'unavailable',
      environmentLabel: 'Not connected (Preview mode)',
      createdAt: new Date().toISOString(),
    }
  }

  async getSessionStatus(sessionId: string): Promise<ExecutionSession> {
    return {
      sessionId,
      problemSlug: sessionId.replace(/^preview-/, ''),
      state: 'unavailable',
      environmentLabel: 'Not connected (Preview mode)',
      createdAt: new Date().toISOString(),
    }
  }

  async sendTerminalInput(_sessionId: string, _data: string): Promise<void> {
    // No-op in preview mode; terminal widget handles local preview notice.
  }

  async resizeTerminal(_sessionId: string, _cols: number, _rows: number): Promise<void> {
    // No-op in preview mode.
  }

  onTerminalOutput(_sessionId: string, _listener: TerminalOutputListener): () => void {
    return () => {}
  }

  async runSourceFiles(request: RunSourceRequest): Promise<ExecutionOutcome> {
    return {
      available: false,
      requestId: request.requestId,
      sessionId: request.sessionId,
      status: 'unavailable',
      message: UNAVAILABLE_MESSAGE,
      compilerStdout: '',
      compilerStderr: '',
      stdout: '',
      stderr: '',
      exitCode: null,
      durationMs: null,
    }
  }

  async submitSolution(request: RunSourceRequest): Promise<ExecutionOutcome> {
    return {
      available: false,
      requestId: request.requestId,
      sessionId: request.sessionId,
      status: 'unavailable',
      message: UNAVAILABLE_MESSAGE,
      compilerStdout: '',
      compilerStderr: '',
      stdout: '',
      stderr: '',
      exitCode: null,
      durationMs: null,
      validationPassed: false,
      checkResults: [
        {
          checkId: `pending-${request.problemSlug}`,
          label: 'Execution Sandbox',
          status: 'unavailable',
          expected: 'Connected Linux execution backend',
          actual: 'No backend configured',
          message: 'Automated validation requires a connected Linux execution sandbox.',
          durationMs: null,
        },
      ],
    }
  }

  async destroySession(_sessionId: string): Promise<void> {
    // No-op in preview mode.
  }
}
