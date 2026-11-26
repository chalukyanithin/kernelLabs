import { execFile, spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { promisify } from 'node:util'
import type { ServerConfig } from '../config/env.js'
import type { SessionLimits, SourceFileInput } from '../types/contracts.js'
import { BoundedOutputBuffer } from '../utils/streamLimit.js'
import type {
  ContainerInstance,
  ContainerProvider,
  ExecCommandResult,
} from './containerProvider.js'

const execFileAsync = promisify(execFile)

export class DockerContainerProvider implements ContainerProvider {
  private readonly config: ServerConfig

  constructor(config: ServerConfig) {
    this.config = config
  }

  async createAndStart(sessionId: string, limits: SessionLimits): Promise<ContainerInstance> {
    const args = [
      'run',
      '-d',
      '--rm',
      '--name',
      `ka-sess-${sessionId.slice(0, 16)}`,
      '--label',
      'kernelarena.managed=true',
      '--label',
      `kernelarena.session=${sessionId}`,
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

  async writeFiles(containerId: string, files: SourceFileInput[]): Promise<void> {
    for (const file of files) {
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
        child.stderr.on('data', (chunk: Buffer) => {
          stderr += chunk.toString('utf8')
        })
        child.on('error', reject)
        child.on('close', (code) => {
          if (code === 0) {
            resolve()
          } else {
            reject(new Error(`Failed to write ${file.path}: ${stderr.trim() || `exit ${code}`}`))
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
    options: { timeoutMs: number; maxOutputBytes: number },
  ): Promise<ExecCommandResult> {
    const start = performance.now()
    const stdoutBuf = new BoundedOutputBuffer(options.maxOutputBytes)
    const stderrBuf = new BoundedOutputBuffer(options.maxOutputBytes)

    return new Promise<ExecCommandResult>((resolve, reject) => {
      const child = spawn('docker', ['exec', containerId, ...argv], {
        stdio: ['ignore', 'pipe', 'pipe'],
      })

      let timedOut = false
      let outputExceeded = false
      let settled = false

      const killProcessTree = () => {
        try {
          child.kill('SIGKILL')
        } catch {
          // Ignore
        }
        // Kill all user processes inside the container except PID 1 (sleep infinity)
        execFile('docker', ['exec', containerId, 'pkill', '-KILL', '-u', '10001'], () => {})
      }

      const timer = setTimeout(() => {
        timedOut = true
        killProcessTree()
      }, options.timeoutMs)

      const checkOutputLimit = () => {
        if (stdoutBuf.isTruncated() || stderrBuf.isTruncated()) {
          if (!outputExceeded) {
            outputExceeded = true
            killProcessTree()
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
        if (!settled) {
          settled = true
          reject(err)
        }
      })

      child.on('close', async (code) => {
        clearTimeout(timer)
        if (settled) return
        settled = true

        const durationMs = Math.round(performance.now() - start)
        let oomKilled = false
        if (code === 137 && !timedOut && !outputExceeded) {
          oomKilled = await this.checkOomKilled(containerId)
        }

        resolve({
          stdout: stdoutBuf.toString(),
          stderr: stderrBuf.toString(),
          exitCode: code,
          timedOut,
          outputExceeded,
          oomKilled,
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

  spawnInteractiveShell(containerId: string): ChildProcessWithoutNullStreams {
    // Use script(1) inside the container to allocate a real Linux PTY without host native addons.
    return spawn(
      'docker',
      ['exec', '-i', containerId, 'script', '-qfc', '/bin/bash', '/dev/null'],
      { stdio: ['pipe', 'pipe', 'pipe'] },
    )
  }

  async destroyContainer(containerId: string): Promise<void> {
    try {
      await execFileAsync('docker', ['rm', '-f', containerId], { timeout: 10000 })
    } catch {
      // Idempotent cleanup: container may already be removed (--rm or expired)
    }
  }

  async reconcileOrphans(activeSessionIds: Set<string>): Promise<number> {
    try {
      const { stdout } = await execFileAsync(
        'docker',
        [
          'ps',
          '-a',
          '--filter',
          'label=kernelarena.managed=true',
          '--format',
          '{{.ID}} {{.Label "kernelarena.session"}}',
        ],
        { timeout: 10000 },
      )

      const lines = stdout
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)

      let removed = 0
      for (const line of lines) {
        const [containerId, sessId] = line.split(/\s+/, 2)
        if (containerId && (!sessId || !activeSessionIds.has(sessId))) {
          await this.destroyContainer(containerId)
          removed++
        }
      }
      return removed
    } catch {
      return 0
    }
  }
}
