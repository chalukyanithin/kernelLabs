import type { ServerConfig } from '../config/env.js'
import type { ContainerProvider, ExecCommandResult } from '../containers/containerProvider.js'
import type { ManagedSession } from '../sessions/sessionManager.js'
import { SessionError } from '../sessions/sessionManager.js'
import type { ExecutionResponseBody, SourceFileInput } from '../types/contracts.js'
import { validateRelativeSourcePath, validateSourceFiles } from '../utils/pathSecurity.js'

export interface CompileAndRunResult {
  compileResult: ExecCommandResult
  runResult: ExecCommandResult | null
  files: SourceFileInput[]
  entrypoint: string
}

export class ExecutionOrchestrator {
  private readonly config: ServerConfig
  private readonly provider: ContainerProvider

  constructor(config: ServerConfig, provider: ContainerProvider) {
    this.config = config
    this.provider = provider
  }

  async compileAndRun(
    session: ManagedSession,
    requestId: string,
    rawFiles: SourceFileInput[],
    rawEntrypoint: string,
    options: { runBinary?: boolean } = { runBinary: true },
  ): Promise<{ compiled: CompileAndRunResult; response?: ExecutionResponseBody }> {
    if (!session.containerId || session.state !== 'ready') {
      throw new SessionError(409, 'SESSION_NOT_READY', `Session is in state '${session.state}'.`)
    }

    if (session.inFlight) {
      throw new SessionError(409, 'EXECUTION_IN_PROGRESS', 'An execution is already running for this session.')
    }

    const files = validateSourceFiles(rawFiles, this.config.maxFileSizeBytes)
    const entrypoint = validateRelativeSourcePath(rawEntrypoint)
    if (!files.some((f) => f.path === entrypoint)) {
      throw new SessionError(400, 'MISSING_ENTRYPOINT', `Entrypoint '${entrypoint}' is not in submitted files.`)
    }

    session.inFlight = true
    session.state = 'running'

    try {
      await this.provider.writeFiles(session.containerId, files)

      // Server-controlled GCC compilation (no user shell interpolation)
      const compileResult = await this.provider.execCommand(
        session.containerId,
        ['gcc', '-Wall', '-Wextra', '-Werror', '-O2', `/workspace/${entrypoint}`, '-o', '/workspace/solution'],
        {
          timeoutMs: this.config.executionTimeoutMs,
          maxOutputBytes: this.config.maxOutputBytes,
        },
      )

      if (compileResult.timedOut) {
        return {
          compiled: { compileResult, runResult: null, files, entrypoint },
          response: {
            requestId,
            sessionId: session.sessionId,
            status: 'time_limit_exceeded',
            message: 'Compilation timed out.',
            compilerStdout: compileResult.stdout,
            compilerStderr: compileResult.stderr,
            stdout: '',
            stderr: '',
            exitCode: compileResult.exitCode,
            durationMs: compileResult.durationMs,
          },
        }
      }

      if (compileResult.exitCode !== 0) {
        return {
          compiled: { compileResult, runResult: null, files, entrypoint },
          response: {
            requestId,
            sessionId: session.sessionId,
            status: 'compile_error',
            message: 'Compilation failed with GCC errors.',
            compilerStdout: compileResult.stdout,
            compilerStderr: compileResult.stderr,
            stdout: '',
            stderr: '',
            exitCode: compileResult.exitCode,
            durationMs: compileResult.durationMs,
          },
        }
      }

      if (options.runBinary === false) {
        return {
          compiled: { compileResult, runResult: null, files, entrypoint },
        }
      }

      const runResult = await this.provider.execCommand(
        session.containerId,
        ['/workspace/solution'],
        {
          timeoutMs: this.config.executionTimeoutMs,
          maxOutputBytes: this.config.maxOutputBytes,
        },
      )

      const response = this.buildExecutionResponse(requestId, session.sessionId, compileResult, runResult)
      return {
        compiled: { compileResult, runResult, files, entrypoint },
        response,
      }
    } finally {
      session.inFlight = false
      if (session.state === 'running') {
        session.state = 'ready'
      }
      session.lastActivityMs = Date.now()
    }
  }

  buildExecutionResponse(
    requestId: string,
    sessionId: string,
    compileResult: ExecCommandResult,
    runResult: ExecCommandResult,
  ): ExecutionResponseBody {
    if (runResult.timedOut) {
      return {
        requestId,
        sessionId,
        status: 'time_limit_exceeded',
        message: `Execution exceeded the ${this.config.executionTimeoutMs}ms time limit and was terminated.`,
        compilerStdout: compileResult.stdout,
        compilerStderr: compileResult.stderr,
        stdout: runResult.stdout,
        stderr: runResult.stderr,
        exitCode: runResult.exitCode,
        durationMs: runResult.durationMs,
      }
    }

    if (runResult.oomKilled) {
      return {
        requestId,
        sessionId,
        status: 'memory_limit_exceeded',
        message: `Process exceeded the ${this.config.sessionMemoryMb} MB memory limit and was OOM-killed.`,
        compilerStdout: compileResult.stdout,
        compilerStderr: compileResult.stderr,
        stdout: runResult.stdout,
        stderr: runResult.stderr,
        exitCode: runResult.exitCode,
        durationMs: runResult.durationMs,
      }
    }

    if (runResult.outputExceeded) {
      return {
        requestId,
        sessionId,
        status: 'output_limit_exceeded',
        message: `Output exceeded the ${this.config.maxOutputBytes} byte limit and was terminated.`,
        compilerStdout: compileResult.stdout,
        compilerStderr: compileResult.stderr,
        stdout: runResult.stdout,
        stderr: runResult.stderr,
        exitCode: runResult.exitCode,
        durationMs: runResult.durationMs,
      }
    }

    if (runResult.exitCode !== 0) {
      return {
        requestId,
        sessionId,
        status: 'runtime_error',
        message: `Program exited with non-zero status ${runResult.exitCode}.`,
        compilerStdout: compileResult.stdout,
        compilerStderr: compileResult.stderr,
        stdout: runResult.stdout,
        stderr: runResult.stderr,
        exitCode: runResult.exitCode,
        durationMs: runResult.durationMs,
      }
    }

    return {
      requestId,
      sessionId,
      status: 'completed',
      message: 'Compilation and execution completed cleanly.',
      compilerStdout: compileResult.stdout,
      compilerStderr: compileResult.stderr,
      stdout: runResult.stdout,
      stderr: runResult.stderr,
      exitCode: runResult.exitCode,
      durationMs: runResult.durationMs,
    }
  }
}
