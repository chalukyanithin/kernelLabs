import { execFile, spawn } from 'node:child_process'
import { promisify } from 'node:util'
import type { ServerConfig } from '../config/env.js'
import type { SessionLimits, SourceFileInput } from '../types/contracts.js'
import { BoundedOutputBuffer } from '../utils/streamLimit.js'
import type {
  ContainerInstance,
  ContainerProvider,
  ContainerRole,
  ExecCommandResult,
  InteractiveShellHandle,
} from './containerProvider.js'

const execFileAsync = promisify(execFile)

export class ContainerCleanupError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ContainerCleanupError'
  }
}

export class DockerContainerProvider implements ContainerProvider {
  private readonly config: ServerConfig

  constructor(config: ServerConfig) {
    this.config = config
  }

  async createAndStart(
    ownerId: string,
    limits: SessionLimits,
    role: ContainerRole,
  ): Promise<ContainerInstance> {
    const prefix = role === 'grading' ? 'ka-grade' : 'ka-play'
    const args = [
      'run',
      '-d',
      '--rm',
      '--name',
      `${prefix}-${ownerId.slice(0, 16)}`,
      '--label',
      'kernelarena.managed=true',
      '--label',
      `kernelarena.role=${role}`,
      '--label',
      `kernelarena.session=${ownerId}`,
      '--user',
      '10001:10001',
      '--cap-drop=ALL',
      '--security-opt=no-new-privileges:true',
      '--network=none',
      '--read-only',
      '--tmpfs',
      '/tmp:rw,noexec,nosuid,nodev,size=32m',
      '--tmpfs',
      '/workspace:rw,exec,nosuid,nodev,size=32m,uid=10001,gid=10001',
      '--memory',
      `${limits.memoryMb}m`,
      '--memory-swap',
      `${limits.memoryMb}m`,
      '--cpus',
      String(limits.cpuCount),
      '--pids-limit',
      String(limits.pidsLimit),
      '--workdir',
      '/workspace',
      this.config.dockerImage,
      'sleep',
      'infinity',
    ]

    const { stdout } = await execFileAsync('docker', args, { timeout: 15000 })
    const containerId = stdout.trim()
    if (!containerId) {
      throw new Error('Docker did not return a container ID.')
    }

    let envLabel = 'Linux container (Docker)'
    try {
      const info = await this.execCommand(
        containerId,
        ['sh', '-c', 'uname -srm; gcc --version | head -n 1'],
        { timeoutMs: 3000, maxOutputBytes: 4096 },
      )
      const lines = info.stdout
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
      if (lines.length > 0) {
        envLabel = lines.join(' • ')
      }
    } catch {
      // Keep fallback label if metadata probe fails
    }

    return { containerId, environmentLabel: envLabel }
  }

  async writeFiles(
    containerId: string,
    files: SourceFileInput[],
    options: { timeoutMs?: number; signal?: AbortSignal } = {},
  ): Promise<void> {
    const totalDeadlineMs = options.timeoutMs ?? 10000
    const startedAt = Date.now()

    for (const file of files) {
      if (options.signal?.aborted) {
        throw new Error('Source synchronization aborted.')
      }

      const elapsed = Date.now() - startedAt
      const remainingMs = totalDeadlineMs - elapsed
      if (remainingMs <= 0) {
        throw new Error(`Source synchronization exceeded ${totalDeadlineMs}ms deadline.`)
      }

      const targetPath = `/workspace/${file.path}`
      await new Promise<void>((resolve, reject) => {
        const child = spawn(
          'docker',
          [
            'exec',
            '-i',
            containerId,
            'sh',
            '-c',
            'mkdir -p "$(dirname "$1")" && cat > "$1"',
            '_',
            targetPath,
          ],
          { stdio: ['pipe', 'pipe', 'pipe'] },
        )

        let stderr = ''
        let settled = false

        const cleanup = () => {
          clearTimeout(timer)
          options.signal?.removeEventListener('abort', onAbort)
        }

        const onAbort = () => {
          try {
            child.kill('SIGKILL')
          } catch {
            // Ignore
          }
          if (!settled) {
            settled = true
            cleanup()
            reject(new Error('Source synchronization aborted.'))
          }
        }

        const timer = setTimeout(() => {
          try {
            child.kill('SIGKILL')
          } catch {
            // Ignore
          }
          if (!settled) {
            settled = true
            cleanup()
            reject(new Error(`Timed out writing ${file.path} to container.`))
          }
        }, remainingMs)

        options.signal?.addEventListener('abort', onAbort, { once: true })

        child.stderr.on('data', (chunk: Buffer) => {
          stderr += chunk.toString('utf8')
        })
        child.on('error', (err) => {
          if (!settled) {
            settled = true
            cleanup()
            reject(err)
          }
        })
        child.on('close', (code) => {
          if (!settled) {
            settled = true
            cleanup()
            if (code === 0) {
              resolve()
            } else {
              reject(new Error(`Failed to write ${file.path}: ${stderr.trim() || `exit ${code}`}`))
            }
          }
        })

        child.stdin.write(file.content)
        child.stdin.end()
      })
    }
  }

  async execCommand(
    containerId: string,
    argv: string[],
    options: { timeoutMs: number; maxOutputBytes: number; signal?: AbortSignal },
  ): Promise<ExecCommandResult> {
    const start = performance.now()
    const stdoutBuf = new BoundedOutputBuffer(options.maxOutputBytes)
    const stderrBuf = new BoundedOutputBuffer(options.maxOutputBytes)

    return new Promise<ExecCommandResult>((resolve, reject) => {
      if (options.signal?.aborted) {
        resolve({
          stdout: '',
          stderr: '',
          exitCode: null,
          timedOut: false,
          outputExceeded: false,
          oomKilled: false,
          aborted: true,
          durationMs: 0,
        })
        return
      }

      const child = spawn('docker', ['exec', containerId, ...argv], {
        stdio: ['ignore', 'pipe', 'pipe'],
      })

      let timedOut = false
      let outputExceeded = false
      let aborted = false
      let settled = false
      let terminationPromise: Promise<void> | null = null

      const terminateWorkload = () => {
        if (!terminationPromise) {
          terminationPromise = (async () => {
            try {
              child.kill('SIGKILL')
            } catch {
              // Ignore
            }
            // Wait for best-effort pkill; if PID quota is exhausted, caller destroys/recreates container
            try {
              await execFileAsync('docker', ['exec', containerId, 'pkill', '-KILL', '-u', '10001'], {
                timeout: 3000,
              })
            } catch {
              // pkill returns non-zero when no matching processes or PID limit prevents exec
            }
          })()
        }
        return terminationPromise
      }

      const onAbort = () => {
        aborted = true
        void terminateWorkload()
      }

      options.signal?.addEventListener('abort', onAbort, { once: true })

      const timer = setTimeout(() => {
        timedOut = true
        void terminateWorkload()
      }, options.timeoutMs)

      const checkOutputLimit = () => {
        if (stdoutBuf.isTruncated() || stderrBuf.isTruncated()) {
          if (!outputExceeded) {
            outputExceeded = true
            void terminateWorkload()
          }
        }
      }

      child.stdout.on('data', (chunk: Buffer) => {
        stdoutBuf.append(chunk)
        checkOutputLimit()
      })

      child.stderr.on('data', (chunk: Buffer) => {
        stderrBuf.append(chunk)
        checkOutputLimit()
      })

      child.on('error', (err) => {
        clearTimeout(timer)
        options.signal?.removeEventListener('abort', onAbort)
        if (!settled) {
          settled = true
          reject(err)
        }
      })

      child.on('close', async (code) => {
        clearTimeout(timer)
        options.signal?.removeEventListener('abort', onAbort)
        if (settled) return
        settled = true

        if (terminationPromise) {
          await terminationPromise
        }

        const durationMs = Math.round(performance.now() - start)
        let oomKilled = false
        if (code === 137 && !timedOut && !outputExceeded && !aborted) {
          oomKilled = await this.checkOomKilled(containerId)
        }

        resolve({
          stdout: stdoutBuf.toString(),
          stderr: stderrBuf.toString(),
          exitCode: code,
          timedOut,
          outputExceeded,
          oomKilled,
          aborted,
          durationMs,
        })
      })
    })
  }

  private async checkOomKilled(containerId: string): Promise<boolean> {
    try {
      const { stdout } = await execFileAsync(
        'docker',
        ['inspect', '-f', '{{.State.OOMKilled}}', containerId],
        { timeout: 3000 },
      )
      return stdout.trim() === 'true'
    } catch {
      return false
    }
  }

  spawnInteractiveShell(containerId: string, terminalId: string): InteractiveShellHandle {
    const winszFile = `/tmp/ka-pty-${terminalId}.winsz`
    const proc = spawn(
      'docker',
      ['exec', '-i', containerId, '/usr/local/bin/ka-pty', winszFile],
      { stdio: ['pipe', 'pipe', 'pipe'] },
    )

    return {
      process: proc,
      resize: async (cols: number, rows: number) => {
        // Write dimensions to winszFile and signal ka-pty with SIGWINCH for real TIOCSWINSZ ioctl
        await execFileAsync(
          'docker',
          [
            'exec',
            containerId,
            'sh',
            '-c',
            'printf "%s %s\\n" "$1" "$2" > "$3" && pkill -WINCH -f "$3" || true',
            '_',
            String(cols),
            String(rows),
            winszFile,
          ],
          { timeout: 2000 },
        )
      },
      terminate: async () => {
        try {
          proc.kill('SIGKILL')
        } catch {
          // Ignore
        }
        try {
          await execFileAsync(
            'docker',
            ['exec', containerId, 'sh', '-c', 'pkill -TERM -f "$1" || true; rm -f "$1"', '_', winszFile],
            { timeout: 2000 },
          )
        } catch {
          // Best-effort cleanup
        }
      },
    }
  }

  async destroyContainer(containerId: string): Promise<void> {
    const maxAttempts = 3
    let lastError: unknown = null

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        await execFileAsync('docker', ['rm', '-f', containerId], { timeout: 10000 })
      } catch (err) {
        lastError = err
      }

      // Verify container is actually gone
      const exists = await this.containerExists(containerId)
      if (!exists) {
        return
      }

      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, attempt * 200))
      }
    }

    throw new ContainerCleanupError(
      `Failed to verify removal of container ${containerId} after ${maxAttempts} attempts: ${
        lastError instanceof Error ? lastError.message : 'unknown error'
      }`,
    )
  }

  private async containerExists(containerId: string): Promise<boolean> {
    try {
      await execFileAsync('docker', ['inspect', containerId], { timeout: 3000 })
      return true
    } catch {
      return false
    }
  }

  async reconcileOrphans(activeSessionIds: Set<string>): Promise<number> {
    const { stdout } = await execFileAsync(
      'docker',
      [
        'ps',
        '-a',
        '--filter',
        'label=kernelarena.managed=true',
        '--format',
        '{{.ID}} {{.Label "kernelarena.session"}} {{.Label "kernelarena.role"}}',
      ],
      { timeout: 10000 },
    )

    const lines = stdout
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)

    let removed = 0
    for (const line of lines) {
      const [containerId, sessId, role] = line.split(/\s+/, 3)
      const isOrphan =
        role === 'grading' || !sessId || !activeSessionIds.has(sessId)
      if (containerId && isOrphan) {
        await this.destroyContainer(containerId)
        removed++
      }
    }
    return removed
  }
}
