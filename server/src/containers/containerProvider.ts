import type { ChildProcessWithoutNullStreams } from 'node:child_process'
import type { SessionLimits, SourceFileInput } from '../types/contracts.js'

export type ContainerRole = 'playground' | 'grading'

export interface ExecCommandResult {
  stdout: string
  stderr: string
  exitCode: number | null
  timedOut: boolean
  outputExceeded: boolean
  oomKilled: boolean
  aborted: boolean
  durationMs: number
}

export interface ContainerInstance {
  containerId: string
  environmentLabel: string
}

export interface InteractiveShellHandle {
  process: ChildProcessWithoutNullStreams
  resize(cols: number, rows: number): Promise<void>
  terminate(): Promise<void>
}

export interface ContainerProvider {
  createAndStart(
    ownerId: string,
    limits: SessionLimits,
    role: ContainerRole,
  ): Promise<ContainerInstance>
  writeFiles(
    containerId: string,
    files: SourceFileInput[],
    options?: { timeoutMs?: number; signal?: AbortSignal },
  ): Promise<void>
  execCommand(
    containerId: string,
    argv: string[],
    options: { timeoutMs: number; maxOutputBytes: number; signal?: AbortSignal },
  ): Promise<ExecCommandResult>
  spawnInteractiveShell(containerId: string, terminalId: string): InteractiveShellHandle
  destroyContainer(containerId: string): Promise<void>
  reconcileOrphans(activeSessionIds: Set<string>): Promise<number>
}
