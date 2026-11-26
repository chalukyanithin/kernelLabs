import type { ServerConfig } from '../config/env.js'
import type { ContainerProvider, ExecCommandResult } from '../containers/containerProvider.js'
import type { ManagedSession } from '../sessions/sessionManager.js'
import type { ExecutionResponseBody, ValidationCheckResult } from '../types/contracts.js'

export interface ValidatorContext {
  config: ServerConfig
  provider: ContainerProvider
  containerId: string
  session: ManagedSession
  requestId: string
  compileResult: ExecCommandResult
  signal?: AbortSignal
}

export interface ProblemValidator {
  readonly problemSlug: string
  validate(ctx: ValidatorContext): Promise<ExecutionResponseBody>
}

export function buildCheck(
  checkId: string,
  label: string,
  status: 'passed' | 'failed' | 'unavailable',
  expected: string,
  actual: string,
  message: string,
  durationMs: number | null = null,
): ValidationCheckResult {
  return {
    checkId,
    label,
    status,
    expected,
    actual,
    message,
    durationMs,
  }
}
