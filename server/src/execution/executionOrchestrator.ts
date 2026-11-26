import type { ServerConfig } from '../config/env.js'
import type { ContainerProvider, ExecCommandResult } from '../containers/containerProvider.js'
import type { ManagedSession, SessionManager } from '../sessions/sessionManager.js'
import { SessionError } from '../sessions/sessionManager.js'
import type { ExecutionResponseBody, SourceFileInput } from '../types/contracts.js'
import { generateSecureId } from '../utils/ids.js'
import { validateRelativeSourcePath, validateSourceFiles } from '../utils/pathSecurity.js'
import type { ProblemValidator } from '../validation/validatorTypes.js'

export class ExecutionOrchestrator {
  private readonly config: ServerConfig
  private readonly provider: ContainerProvider
  private readonly sessionManager: SessionManager

  constructor(
    config: ServerConfig,
    provider: ContainerProvider,
    sessionManager: SessionManager,
  ) {
    this.config = config
    this.provider = provider
    this.sessionManager = sessionManager
  }

  async runInPlayground(
    session: ManagedSession,
    requestId: string,
    rawFiles: SourceFileInput[],
    rawEntrypoint: string,
  ): Promise<ExecutionResponseBody> {
    const files = validateSourceFiles(rawFiles, this.config.maxFileSizeBytes)
    const entrypoint = validateRelativeSourcePath(rawEntrypoint)
    if (!files.some((f) => f.path === entrypoint)) {
      throw new SessionError(
        400,
        'MISSING_ENTRYPOINT',
        `Entrypoint '${entrypoint}' is not in submitted files.`,
      )
    }

    // Immutable snapshot for this run
    const snapshot = files.map((f) => ({ path: f.path, content: f.content }))
    const abortController = this.sessionManager.acquireOperationLock(session, 'run', requestId)

    try {
      const containerId = await this.sessionManager.ensurePlaygroundContainer(session)
      await this.provider.writeFiles(containerId, snapshot, {
        timeoutMs: 10000,
        signal: abortController.signal,
      })

      const compileResult = await this.provider.execCommand(
        containerId,
        [
          'gcc',
          '-Wall',
          '-Wextra',
          '-Werror',
          '-O2',
          `/workspace/${entrypoint}`,
          '-o',
          '/workspace/solution',
        ],
        {
          timeoutMs: this.config.executionTimeoutMs,
          maxOutputBytes: this.config.maxOutputBytes,
          signal: abortController.signal,
        },
      )

      if (compileResult.aborted || abortController.signal.aborted) {
        return this.abortedResponse(requestId, session.sessionId)
      }

      if (compileResult.timedOut) {
        await this.invalidatePlayground(session, containerId)
        return {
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
        }
      }

      if (compileResult.exitCode !== 0) {
        return {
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
        }
      }

      const runResult = await this.provider.execCommand(containerId, ['/workspace/solution'], {
        timeoutMs: this.config.executionTimeoutMs,
        maxOutputBytes: this.config.maxOutputBytes,
        signal: abortController.signal,
      })

      if (runResult.aborted || abortController.signal.aborted) {
        await this.invalidatePlayground(session, containerId)
        return this.abortedResponse(requestId, session.sessionId)
      }

      if (runResult.timedOut || runResult.outputExceeded || runResult.oomKilled) {
        await this.invalidatePlayground(session, containerId)
      }

      return this.buildExecutionResponse(requestId, session.sessionId, compileResult, runResult)
    } catch (err) {
      if (abortController.signal.aborted) {
        return this.abortedResponse(requestId, session.sessionId)
      }
      return {
        requestId,
        sessionId: session.sessionId,
        status: 'infrastructure_error',
        message: err instanceof Error ? err.message : 'Playground execution infrastructure error.',
        compilerStdout: '',
        compilerStderr: '',
        stdout: '',
        stderr: '',
        exitCode: null,
        durationMs: null,
      }
    } finally {
      this.sessionManager.releaseOperationLock(session, requestId)
    }
  }

  async gradeSubmission(
    session: ManagedSession,
    requestId: string,
    rawFiles: SourceFileInput[],
    rawEntrypoint: string,
    validator: ProblemValidator,
  ): Promise<ExecutionResponseBody> {
    const files = validateSourceFiles(rawFiles, this.config.maxFileSizeBytes)
    const entrypoint = validateRelativeSourcePath(rawEntrypoint)
    if (!files.some((f) => f.path === entrypoint)) {
      throw new SessionError(
        400,
        'MISSING_ENTRYPOINT',
        `Entrypoint '${entrypoint}' is not in submitted files.`,
      )
    }

    // Immutable server-side snapshot dedicated to this submission
    const snapshot = files.map((f) => ({ path: f.path, content: f.content }))
    const abortController = this.sessionManager.acquireOperationLock(session, 'submit', requestId)

    const totalTimer = setTimeout(() => {
      abortController.abort(new Error('Submission exceeded total grading time budget.'))
    }, this.config.submissionTotalTimeoutMs)

    let gradingContainerId: string | null = null

    try {
      this.sessionManager.assertGlobalContainerCapacity()
      const gradingOwnerId = `${session.sessionId.slice(0, 8)}-${generateSecureId(6)}`
      const instance = await this.provider.createAndStart(
        gradingOwnerId,
        session.limits,
        'grading',
      )
      gradingContainerId = instance.containerId
      this.sessionManager.registerGradingContainer(gradingContainerId)

      if (abortController.signal.aborted) {
        return this.abortedResponse(requestId, session.sessionId)
      }

      await this.provider.writeFiles(gradingContainerId, snapshot, {
        timeoutMs: 8000,
        signal: abortController.signal,
      })

      const compileResult = await this.provider.execCommand(
        gradingContainerId,
        [
          'gcc',
          '-Wall',
          '-Wextra',
          '-Werror',
          '-O2',
          `/workspace/${entrypoint}`,
          '-o',
          '/workspace/solution',
        ],
        {
          timeoutMs: this.config.executionTimeoutMs,
          maxOutputBytes: this.config.maxOutputBytes,
          signal: abortController.signal,
        },
      )

      if (compileResult.aborted || abortController.signal.aborted) {
        return {
          ...this.abortedResponse(requestId, session.sessionId),
          validationPassed: false,
        }
      }

      if (compileResult.timedOut) {
        return {
          requestId,
          sessionId: session.sessionId,
          status: 'time_limit_exceeded',
          message: 'Compilation timed out in grading sandbox.',
          compilerStdout: compileResult.stdout,
          compilerStderr: compileResult.stderr,
          stdout: '',
          stderr: '',
          exitCode: compileResult.exitCode,
          durationMs: compileResult.durationMs,
          validationPassed: false,
        }
      }

      if (compileResult.exitCode !== 0) {
        return {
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
          validationPassed: false,
          checkResults: [
            {
              checkId: 'compile',
              label: 'Compiles cleanly with GCC (-Wall -Wextra -Werror)',
              status: 'failed',
              expected: 'exitCode = 0',
              actual: `exitCode = ${compileResult.exitCode}`,
              message: 'Fix compilation errors before running problem checks.',
              durationMs: compileResult.durationMs,
            },
          ],
        }
      }

      const result = await validator.validate({
        config: this.config,
        provider: this.provider,
        containerId: gradingContainerId,
        session,
        requestId,
        compileResult,
        signal: abortController.signal,
      })

      const hasUnavailable = result.checkResults?.some((c) => c.status === 'unavailable') ?? false
      if (hasUnavailable) {
        return {
          ...result,
          status: 'validation_unavailable',
          validationPassed: false,
          message: 'Required trusted validation checks were unavailable.',
        }
      }

      return result
    } catch (err) {
      if (abortController.signal.aborted) {
        return {
          ...this.abortedResponse(requestId, session.sessionId),
          validationPassed: false,
        }
      }
      if (err instanceof SessionError) throw err
      return {
        requestId,
        sessionId: session.sessionId,
        status: 'infrastructure_error',
        message: err instanceof Error ? err.message : 'Grading infrastructure error.',
        compilerStdout: '',
        compilerStderr: '',
        stdout: '',
        stderr: '',
        exitCode: null,
        durationMs: null,
        validationPassed: false,
      }
    } finally {
      clearTimeout(totalTimer)
      if (gradingContainerId) {
        this.sessionManager.unregisterGradingContainer(gradingContainerId)
        try {
          await this.provider.destroyContainer(gradingContainerId)
        } catch {
          // Logged at provider/reconciler level; ensure lock is always released
        }
      }
      this.sessionManager.releaseOperationLock(session, requestId)
    }
  }

  private async invalidatePlayground(session: ManagedSession, containerId: string): Promise<void> {
    session.playgroundInvalidated = true
    if (session.containerId === containerId) {
      session.containerId = null
    }
    try {
      await this.provider.destroyContainer(containerId)
    } catch {
      // Will be reconciled if removal failed
    }
  }

  private abortedResponse(requestId: string, sessionId: string): ExecutionResponseBody {
    return {
      requestId,
      sessionId,
      status: 'session_expired',
      message: 'Execution was cancelled because the session expired or was terminated.',
      compilerStdout: '',
      compilerStderr: '',
      stdout: '',
      stderr: '',
      exitCode: null,
      durationMs: null,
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
