import type { ChildProcessWithoutNullStreams } from 'node:child_process'
import type { SessionLimits, SourceFileInput } from '../types/contracts.js'

export interface ExecCommandResult {
  stdout: string
  stderr: string
  exitCode: number | null
  timedOut: boolean
  outputExceeded: boolean
  oomKilled: boolean
  durationMs: number
}

export interface ContainerInstance {
  containerId: string
  environmentLabel: string
}

export interface ContainerProvider {
  createAndStart(sessionId: string, limits: SessionLimits): Promise<ContainerInstance>
  writeFiles(containerId: string, files: SourceFileInput[]): Promise<void>
  execCommand(
    containerId: string,
    argv: string[],
    options: { timeoutMs: number; maxOutputBytes: number },
  ): Promise<ExecCommandResult>
  spawnInteractiveShell(containerId: string): ChildProcessWithoutNullStreams
  destroyContainer(containerId: string): Promise<void>
  reconcileOrphans(activeSessionIds: Set<string>): Promise<number>
}
