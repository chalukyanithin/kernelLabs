import { execFile, spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { ServerConfig } from '../config/env.js'
import type { SourceFileInput } from '../types/contracts.js'
import { generateSecureId } from '../utils/ids.js'
import type {
  ContainerInstance,
  ContainerProvider,
  ContainerRole,
  ExecCommandResult,
  InteractiveShellHandle,
} from './containerProvider.js'

const DEFAULT_WSL_BASE_DIR = '/tmp/ka-wsl'
const DEFAULT_WSL_TOOLS_DIR = '/tmp/ka-tools'

/**
 * Rewrites container-style absolute paths (/workspace, /usr/local/lib/libka_audit.so,
 * /usr/local/bin/ka-pty, /tmp/ka_audit) to session-scoped WSL paths so existing
 * orchestrator and validator commands work without Docker.
 */
export function rewriteWslArg(
  arg: string,
  sessionRoot: string,
  toolsDir: string = DEFAULT_WSL_TOOLS_DIR,
): string {
  return arg
    .replaceAll('/usr/local/lib/libka_audit.so', `${toolsDir}/libka_audit.so`)
    .replaceAll('/usr/local/bin/ka-pty', `${toolsDir}/ka-pty`)
    .replaceAll('/tmp/ka_audit', `${sessionRoot}/tmp/ka_audit`)
    .replaceAll('/workspace/', `${sessionRoot}/workspace/`)
    .replace(/(^|[^A-Za-z0-9_])\/workspace(?=$|[^A-Za-z0-9_/])/g, `$1${sessionRoot}/workspace`)
}

function posixQuote(value: string): string {
  return `'${value.replaceAll("'", `'\\''`)}'`
}

function runWslCommand(
  distro: string,
  argv: string[],
  options: { timeoutMs?: number; stdin?: string; signal?: AbortSignal } = {},
): Promise<{ stdout: string; stderr: string; exitCode: number | null }> {
  return new Promise((resolve, reject) => {
    const child = spawn('wsl', ['-d', distro, '--', ...argv], {
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    })

    let stdout = ''
    let stderr = ''
    let settled = false

    const finish = (err: Error | null, code: number | null = null) => {
      if (settled) return
      settled = true
      if (timer) clearTimeout(timer)
      if (options.signal) options.signal.removeEventListener('abort', onAbort)
      if (err) reject(err)
      else resolve({ stdout, stderr, exitCode: code })
    }

    const onAbort = () => {
      try {
        child.kill('SIGKILL')
      } catch {
        // ignore
      }
      finish(new Error('WSL operation aborted'))
    }

    if (options.signal) {
      if (options.signal.aborted) {
        onAbort()
        return
      }
      options.signal.addEventListener('abort', onAbort, { once: true })
    }

    const timer =
      options.timeoutMs && options.timeoutMs > 0
        ? setTimeout(() => {
            try {
              child.kill('SIGKILL')
            } catch {
              // ignore
            }
            finish(new Error(`WSL command timed out after ${options.timeoutMs}ms`))
          }, options.timeoutMs)
        : null

    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString('utf8').replaceAll('\0', '')
    })
    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf8').replaceAll('\0', '')
    })
    child.on('error', (err) => finish(err))
    child.on('close', (code) => finish(null, code))

    if (options.stdin !== undefined) {
      child.stdin.write(options.stdin)
    }
    child.stdin.end()
  })
}

/**
 * Checks whether a WSL distribution is available and has gcc installed.
 */
export async function isWslAvailable(distro: string = 'Ubuntu'): Promise<boolean> {
  return new Promise((resolve) => {
    execFile(
      'wsl',
      ['-d', distro, '--', 'which', 'gcc'],
      { timeout: 30000, windowsHide: true },
      (err, stdout) => {
        resolve(!err && stdout.trim().length > 0)
      },
    )
  })
}

/**
 * Checks whether the Docker daemon is reachable.
 */
export async function isDockerDaemonAvailable(): Promise<boolean> {
  return new Promise((resolve) => {
    execFile(
      'docker',
      ['info', '--format', '{{.ServerVersion}}'],
      { timeout: 4000, windowsHide: true },
      (err, stdout) => {
        resolve(!err && stdout.trim().length > 0)
      },
    )
  })
}

function resolveDockerAssetPath(filename: string): string {
  const here = path.dirname(fileURLToPath(import.meta.url))
  const candidates = [
    path.resolve(here, '../../docker', filename),
    path.resolve(process.cwd(), 'docker', filename),
    path.resolve(process.cwd(), 'server/docker', filename),
  ]
  for (const candidate of candidates) {
    try {
      readFileSync(candidate, 'utf8')
      return candidate
    } catch {
      // try next
    }
  }
  throw new Error(`Could not locate server/docker/${filename} for WSL toolchain setup.`)
}

/**
 * Local-development execution provider backed by WSL2 (Ubuntu).
 *
 * SECURITY NOTE: Unlike DockerContainerProvider, WSL2 shares the user's local
 * Linux distro without per-container namespaces, cgroups, or network isolation.
 * Intended strictly for single-user local development when Docker is unavailable.
 */
export class WslContainerProvider implements ContainerProvider {
  private readonly distro: string
  private readonly baseDir = DEFAULT_WSL_BASE_DIR
  private readonly toolsDir = DEFAULT_WSL_TOOLS_DIR
  private readonly activeContainers = new Set<string>()
  private toolsReadyPromise: Promise<void> | null = null
  private cachedEnvLabel: string | null = null

  constructor(config: ServerConfig) {
    this.distro = config.wslDistro
  }

  private sessionRoot(containerId: string): string {
    return `${this.baseDir}/${containerId}`
  }

  private ensureToolsCompiled(): Promise<void> {
    if (this.toolsReadyPromise) return this.toolsReadyPromise

    this.toolsReadyPromise = (async () => {
      const auditSrc = readFileSync(resolveDockerAssetPath('ka_audit.c'), 'utf8')
      const ptySrc = readFileSync(resolveDockerAssetPath('ka_pty.c'), 'utf8')
      const auditB64 = Buffer.from(auditSrc, 'utf8').toString('base64')
      const ptyB64 = Buffer.from(ptySrc, 'utf8').toString('base64')

      const script = [
        'set -e',
        `mkdir -p "${this.toolsDir}" "${this.baseDir}"`,
        `if [ ! -f "${this.toolsDir}/libka_audit.so" ]; then`,
        `  echo "${auditB64}" | base64 -d > "${this.toolsDir}/ka_audit.c"`,
        `  gcc -shared -fPIC -O2 -Wall -Wextra "${this.toolsDir}/ka_audit.c" -o "${this.toolsDir}/libka_audit.so" -ldl`,
        `fi`,
        `if [ ! -x "${this.toolsDir}/ka-pty" ]; then`,
        `  echo "${ptyB64}" | base64 -d > "${this.toolsDir}/ka_pty.c"`,
        `  gcc -O2 -Wall -Wextra "${this.toolsDir}/ka_pty.c" -o "${this.toolsDir}/ka-pty"`,
        `fi`,
      ].join('\n')

      const res = await runWslCommand(this.distro, ['bash', '-c', script], {
        timeoutMs: 30000,
      })
      if (res.exitCode !== 0) {
        throw new Error(`Failed to compile WSL helper tools: ${res.stderr || res.stdout}`)
      }
    })().catch((err) => {
      this.toolsReadyPromise = null
      throw err
    })

    return this.toolsReadyPromise
  }

  private async getEnvironmentLabel(): Promise<string> {
    if (this.cachedEnvLabel) return this.cachedEnvLabel
    try {
      const res = await runWslCommand(
        this.distro,
        ['bash', '-lc', 'echo "$(uname -r) · $(gcc --version | head -n 1)"'],
        { timeoutMs: 5000 },
      )
      const info = res.stdout.trim()
      this.cachedEnvLabel = info
        ? `WSL2 ${this.distro} · ${info} (Local Dev)`
        : `WSL2 ${this.distro} (Local Dev)`
    } catch {
      this.cachedEnvLabel = `WSL2 ${this.distro} (Local Dev)`
    }
    return this.cachedEnvLabel
  }

  async createAndStart(
    _ownerId: string,
    _limits: ServerConfig extends never ? never : import('../types/contracts.js').SessionLimits,
    role: ContainerRole,
  ): Promise<ContainerInstance> {
    await this.ensureToolsCompiled()
    const containerId = `ka-wsl-${role}-${generateSecureId(8)}`
    const root = this.sessionRoot(containerId)

    const res = await runWslCommand(
      this.distro,
      ['mkdir', '-p', `${root}/workspace`, `${root}/tmp`],
      { timeoutMs: 30000 },
    )
    if (res.exitCode !== 0) {
      throw new Error(`Failed to create WSL workspace: ${res.stderr || res.stdout}`)
    }

    this.activeContainers.add(containerId)
    const environmentLabel = await this.getEnvironmentLabel()
    return { containerId, environmentLabel }
  }

  async writeFiles(
    containerId: string,
    files: SourceFileInput[],
    options?: { timeoutMs?: number; signal?: AbortSignal },
  ): Promise<void> {
    const root = this.sessionRoot(containerId)
    const timeoutMs = options?.timeoutMs ?? 10000

    for (const file of files) {
      const target = `${root}/workspace/${file.path}`
      const dir = path.posix.dirname(target)
      const b64 = Buffer.from(file.content, 'utf8').toString('base64')
      const script = [
        'set -e',
        `mkdir -p ${posixQuote(dir)}`,
        `base64 -d <<'__KA_B64__' > ${posixQuote(target)}`,
        b64,
        '__KA_B64__',
        '',
      ].join('\n')

      let res = await runWslCommand(this.distro, ['bash', '-s'], {
        timeoutMs,
        stdin: script,
        signal: options?.signal,
      })

      if (res.exitCode !== 0 && res.stderr.includes('Wsl/Service/')) {
        await new Promise((r) => setTimeout(r, 600))
        res = await runWslCommand(this.distro, ['bash', '-s'], {
          timeoutMs,
          stdin: script,
          signal: options?.signal,
        })
      }

      if (res.exitCode !== 0) {
        throw new Error(`Failed to write file ${file.path} in WSL: ${res.stderr || res.stdout}`)
      }
    }
  }

  async execCommand(
    containerId: string,
    argv: string[],
    options: { timeoutMs: number; maxOutputBytes: number; signal?: AbortSignal },
  ): Promise<ExecCommandResult> {
    const root = this.sessionRoot(containerId)
    const rewrittenArgv = argv.map((arg) => rewriteWslArg(arg, root, this.toolsDir))
    const runId = generateSecureId(6)
    const pidFile = `${root}/tmp/run_${runId}.pid`
    const startedAt = Date.now()

    if (options.signal?.aborted) {
      return {
        stdout: '',
        stderr: '',
        exitCode: null,
        timedOut: false,
        outputExceeded: false,
        oomKilled: false,
        aborted: true,
        durationMs: 0,
      }
    }

    return new Promise((resolve) => {
      // setsid gives the executed command its own process group/session so we can
      // terminate the entire process tree (including forked children) on timeout.
      const execScript = [
        `echo $$ > ${posixQuote(pidFile)}`,
        `cd ${posixQuote(`${root}/workspace`)} || exit 1`,
        `exec ${rewrittenArgv.map(posixQuote).join(' ')}`,
        '',
      ].join('\n')

      const child = spawn('wsl', ['-d', this.distro, '--', 'setsid', '-w', 'bash', '-s'], {
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true,
      })
      child.stdin.write(execScript)
      child.stdin.end()

      const stdoutChunks: Buffer[] = []
      const stderrChunks: Buffer[] = []
      let totalBytes = 0
      let timedOut = false
      let outputExceeded = false
      let aborted = false
      let settled = false

      const killWslProcessGroup = () => {
        const killScript = [
          `if [ -f ${posixQuote(pidFile)} ]; then`,
          `  p=$(cat ${posixQuote(pidFile)} 2>/dev/null || true)`,
          `  if [ -n "$p" ]; then kill -KILL -"$p" "$p" 2>/dev/null || true; fi`,
          `  rm -f ${posixQuote(pidFile)}`,
          `fi`,
          '',
        ].join('\n')
        const killer = spawn('wsl', ['-d', this.distro, '--', 'bash', '-s'], {
          stdio: ['pipe', 'ignore', 'ignore'],
          windowsHide: true,
        })
        killer.stdin.write(killScript)
        killer.stdin.end()
        try {
          child.kill('SIGKILL')
        } catch {
          // ignore
        }
      }

      const finish = (exitCode: number | null) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        if (options.signal) options.signal.removeEventListener('abort', onAbort)
        execFile(
          'wsl',
          ['-d', this.distro, '--', 'rm', '-f', pidFile],
          { timeout: 2000, windowsHide: true },
          () => {
            // ignore
          },
        )
        resolve({
          stdout: Buffer.concat(stdoutChunks).toString('utf8'),
          stderr: Buffer.concat(stderrChunks).toString('utf8'),
          exitCode,
          timedOut,
          outputExceeded,
          oomKilled: false,
          aborted,
          durationMs: Date.now() - startedAt,
        })
      }

      const onAbort = () => {
        aborted = true
        killWslProcessGroup()
      }

      if (options.signal) {
        options.signal.addEventListener('abort', onAbort, { once: true })
      }

      const timer = setTimeout(() => {
        timedOut = true
        killWslProcessGroup()
      }, options.timeoutMs)

      const appendChunk = (target: Buffer[], chunk: Buffer) => {
        if (outputExceeded) return
        if (totalBytes + chunk.length > options.maxOutputBytes) {
          const remaining = Math.max(0, options.maxOutputBytes - totalBytes)
          if (remaining > 0) {
            target.push(chunk.subarray(0, remaining))
            totalBytes += remaining
          }
          outputExceeded = true
          killWslProcessGroup()
          return
        }
        target.push(chunk)
        totalBytes += chunk.length
      }

      child.stdout.on('data', (chunk: Buffer) => appendChunk(stdoutChunks, chunk))
      child.stderr.on('data', (chunk: Buffer) => appendChunk(stderrChunks, chunk))
      child.on('error', () => finish(null))
      child.on('close', (code) => finish(code))
    })
  }

  spawnInteractiveShell(containerId: string, terminalId: string): InteractiveShellHandle {
    const root = this.sessionRoot(containerId)
    const winszPath = `${root}/tmp/ka-pty-${terminalId}.winsz`
    const pidPath = `${root}/tmp/ka-pty-${terminalId}.pid`

    const proc = spawn(
      'wsl',
      [
        '-d',
        this.distro,
        '--',
        'bash',
        '-lc',
        `echo $$ > ${posixQuote(pidPath)}; cd ${posixQuote(`${root}/workspace`)} && exec ${posixQuote(`${this.toolsDir}/ka-pty`)} ${posixQuote(winszPath)}`,
      ],
      {
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true,
      },
    )

    return {
      process: proc,
      resize: async (cols: number, rows: number) => {
        const safeCols = Math.max(10, Math.min(500, Math.floor(cols)))
        const safeRows = Math.max(5, Math.min(200, Math.floor(rows)))
        const script = [
          `printf "%d %d\\n" ${safeCols} ${safeRows} > ${posixQuote(winszPath)}`,
          `if [ -f ${posixQuote(pidPath)} ]; then kill -WINCH "$(cat ${posixQuote(pidPath)} 2>/dev/null)" 2>/dev/null || true; fi`,
          '',
        ].join('\n')
        await runWslCommand(this.distro, ['bash', '-s'], {
          timeoutMs: 3000,
          stdin: script,
        }).catch(() => {
          // ignore transient resize failure if shell exited
        })
      },
      terminate: async () => {
        const script = [
          `if [ -f ${posixQuote(pidPath)} ]; then`,
          `  p=$(cat ${posixQuote(pidPath)} 2>/dev/null || true)`,
          `  if [ -n "$p" ]; then kill -TERM "$p" 2>/dev/null || true; fi`,
          `fi`,
          `rm -f ${posixQuote(pidPath)} ${posixQuote(winszPath)}`,
          '',
        ].join('\n')
        await runWslCommand(this.distro, ['bash', '-s'], {
          timeoutMs: 3000,
          stdin: script,
        }).catch(() => {
          // ignore
        })
        if (!proc.killed) {
          try {
            proc.kill('SIGKILL')
          } catch {
            // ignore
          }
        }
      },
    }
  }

  async destroyContainer(containerId: string): Promise<void> {
    const root = this.sessionRoot(containerId)
    await runWslCommand(this.distro, ['rm', '-rf', root], { timeoutMs: 30000 })
    this.activeContainers.delete(containerId)
  }

  async reconcileOrphans(activeSessionIds: Set<string>): Promise<number> {
    const res = await runWslCommand(
      this.distro,
      ['bash', '-c', `ls -1 "${this.baseDir}" 2>/dev/null || true`],
      { timeoutMs: 30000 },
    )
    const entries = res.stdout
      .split('\n')
      .map((s) => s.trim())
      .filter((s) => s.startsWith('ka-wsl-'))

    let removed = 0
    for (const entry of entries) {
      if (!this.activeContainers.has(entry) && !activeSessionIds.has(entry)) {
        await this.destroyContainer(entry)
        removed += 1
      }
    }
    return removed
  }
}
