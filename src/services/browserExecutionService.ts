import type {
  ExecutionOutcome,
  ExecutionService,
  ExecutionSession,
  RunSourceRequest,
  TerminalOutputListener,
  TerminalStatusListener,
  ValidationCheckResult,
} from '../types/execution'

const HARNESS_C = `#undef main
#include <stdio.h>

extern void swap_ints(int *a, int *b);

int main(void) {
    int a = 10, b = 25;
    swap_ints(&a, &b);
    printf("TEST_SWAP_BASIC=%s (a=%d b=%d)\\n", (a == 25 && b == 10) ? "PASS" : "FAIL", a, b);

    int c = -7, d = 0;
    swap_ints(&c, &d);
    printf("TEST_SWAP_NEG=%s (c=%d d=%d)\\n", (c == 0 && d == -7) ? "PASS" : "FAIL", c, d);

    int x = 42;
    swap_ints(&x, &x);
    printf("TEST_SWAP_ALIAS=%s (x=%d)\\n", (x == 42) ? "PASS" : "FAIL", x);

    int y = 99;
    swap_ints(NULL, &y);
    swap_ints(&y, NULL);
    printf("TEST_SWAP_NULL=%s (y=%d)\\n", (y == 99) ? "PASS" : "FAIL", y);
    return 0;
}
`

const LINUX_SYSCALL_PROBLEMS = new Set([
  'your-first-system-call',
  'create-a-child-process',
  'the-zombie-process',
])

export class BrowserExecutionService implements ExecutionService {
  readonly isAvailable = true
  readonly providerName = 'BrowserExecutionService (Clang/WASI)'

  private readonly sessions = new Map<string, ExecutionSession>()
  private readonly outputListeners = new Map<string, Set<TerminalOutputListener>>()
  private readonly statusListeners = new Map<string, Set<TerminalStatusListener>>()

  async createSession(problemSlug: string): Promise<ExecutionSession> {
    const sessionId = `browser-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    const session: ExecutionSession = {
      sessionId,
      problemSlug,
      state: 'ready',
      environmentLabel: 'In-Browser LLVM Clang 22 + WASI (Zero-Backend C Sandbox)',
      createdAt: new Date().toISOString(),
    }
    this.sessions.set(sessionId, session)
    return session
  }

  async getSessionStatus(sessionId: string): Promise<ExecutionSession> {
    const existing = this.sessions.get(sessionId)
    if (!existing) {
      return {
        sessionId,
        problemSlug: '',
        state: 'expired',
        environmentLabel: 'In-Browser LLVM Clang 22 + WASI',
        createdAt: new Date().toISOString(),
      }
    }
    return existing
  }

  async sendTerminalInput(sessionId: string, data: string): Promise<void> {
    if (data.includes('\r') || data.includes('\n')) {
      this.emitOutput(
        sessionId,
        '\r\n[Browser WASI mode] No interactive Linux shell here. Use Run or Submit to compile & execute with Clang.\r\n',
      )
    }
  }

  async resizeTerminal(_sessionId: string, _cols: number, _rows: number): Promise<void> {
    // No PTY in browser WASI mode
  }

  onTerminalOutput(sessionId: string, listener: TerminalOutputListener): () => void {
    let set = this.outputListeners.get(sessionId)
    if (!set) {
      set = new Set()
      this.outputListeners.set(sessionId, set)
    }
    set.add(listener)
    listener(
      'KernelLabs Browser C Sandbox (LLVM Clang + WASI)\r\nClick Run or Submit to compile and execute C in your browser.\r\n',
    )
    return () => {
      set?.delete(listener)
    }
  }

  onTerminalStatus(sessionId: string, listener: TerminalStatusListener): () => void {
    let set = this.statusListeners.get(sessionId)
    if (!set) {
      set = new Set()
      this.statusListeners.set(sessionId, set)
    }
    set.add(listener)
    return () => {
      set?.delete(listener)
    }
  }

  async runSourceFiles(request: RunSourceRequest): Promise<ExecutionOutcome> {
    const started = performance.now()

    if (LINUX_SYSCALL_PROBLEMS.has(request.problemSlug)) {
      return {
        available: true,
        requestId: request.requestId,
        sessionId: request.sessionId,
        status: 'validation_unavailable',
        message:
          'Linux kernel syscalls (syscall, SYS_write, SYS_getpid, fork, waitpid) are not available in browser WASI. Start the local Linux backend (npm run dev:server) to run this challenge, or practice userspace C in Lesson 1.',
        compilerStdout: '',
        compilerStderr: '',
        stdout: '',
        stderr: '',
        exitCode: null,
        durationMs: Math.round(performance.now() - started),
      }
    }

    const filesTree: Record<string, string> = {}
    for (const f of request.files) {
      filesTree[f.path] = f.content
    }

    const compile = await this.compileWithClang(
      ['-Wall', '-Wextra', '-Werror', '-O0', request.entrypoint, '-o', 'solution.wasm'],
      filesTree,
    )

    if (!compile.ok || !compile.wasm) {
      return {
        available: true,
        requestId: request.requestId,
        sessionId: request.sessionId,
        status: 'compile_error',
        message: 'Compilation failed.',
        compilerStdout: compile.stdout,
        compilerStderr: compile.stderr,
        stdout: '',
        stderr: '',
        exitCode: compile.exitCode,
        durationMs: Math.round(performance.now() - started),
      }
    }

    const run = await this.executeWasi(compile.wasm, 'solution.wasm')
    return {
      available: true,
      requestId: request.requestId,
      sessionId: request.sessionId,
      status: run.exitCode === 0 ? 'completed' : 'runtime_error',
      message:
        run.exitCode === 0
          ? 'Compiled with Clang (WASI) and executed in browser.'
          : `Program exited with status ${run.exitCode}.`,
      compilerStdout: compile.stdout,
      compilerStderr: compile.stderr,
      stdout: run.stdout,
      stderr: run.stderr,
      exitCode: run.exitCode,
      durationMs: Math.round(performance.now() - started),
    }
  }

  async submitSolution(request: RunSourceRequest): Promise<ExecutionOutcome> {
    const started = performance.now()

    if (LINUX_SYSCALL_PROBLEMS.has(request.problemSlug)) {
      return {
        available: true,
        requestId: request.requestId,
        sessionId: request.sessionId,
        status: 'validation_unavailable',
        message:
          'Linux kernel/syscall grading (fork, waitpid, syscall) requires the local Linux backend (VITE_EXECUTION_API_URL). Browser WASI only runs userspace C.',
        compilerStdout: '',
        compilerStderr: '',
        stdout: '',
        stderr: '',
        exitCode: null,
        durationMs: Math.round(performance.now() - started),
        validationPassed: false,
      }
    }

    const filesTree: Record<string, string> = {}
    for (const f of request.files) {
      filesTree[f.path] = f.content
    }

    const compile = await this.compileWithClang(
      ['-Wall', '-Wextra', '-Werror', '-O0', request.entrypoint, '-o', 'solution.wasm'],
      filesTree,
    )

    const compileCheck: ValidationCheckResult = {
      checkId: 'c-swap-compile',
      label: 'Compiles cleanly with Clang (-Wall -Wextra -Werror)',
      status: compile.ok ? 'passed' : 'failed',
      expected: 'exitCode = 0',
      actual: `exitCode = ${compile.exitCode}`,
      message: compile.ok ? 'Compiled without warnings or errors.' : 'Compilation failed.',
      durationMs: compile.durationMs,
    }

    if (!compile.ok) {
      return {
        available: true,
        requestId: request.requestId,
        sessionId: request.sessionId,
        status: 'compile_error',
        message: 'Compilation failed. Fix compiler diagnostics and re-submit.',
        compilerStdout: compile.stdout,
        compilerStderr: compile.stderr,
        stdout: '',
        stderr: '',
        exitCode: compile.exitCode,
        durationMs: Math.round(performance.now() - started),
        validationPassed: false,
        checkResults: [compileCheck],
      }
    }

    if (request.problemSlug !== 'c-pointer-swap') {
      const run = await this.executeWasi(compile.wasm!, 'solution.wasm')
      return {
        available: true,
        requestId: request.requestId,
        sessionId: request.sessionId,
        status: 'validation_unavailable',
        message: 'No browser-side validator registered for this challenge.',
        compilerStdout: compile.stdout,
        compilerStderr: compile.stderr,
        stdout: run.stdout,
        stderr: run.stderr,
        exitCode: run.exitCode,
        durationMs: Math.round(performance.now() - started),
        validationPassed: false,
      }
    }

    const harnessCompile = await this.compileWithClang(
      [
        '-Wall',
        '-Wextra',
        '-Werror',
        '-O0',
        '-Dmain=ka_user_main',
        request.entrypoint,
        '_ka_harness.c',
        '-o',
        '_ka_test.wasm',
      ],
      { ...filesTree, '_ka_harness.c': HARNESS_C },
    )

    if (!harnessCompile.ok || !harnessCompile.wasm) {
      return {
        available: true,
        requestId: request.requestId,
        sessionId: request.sessionId,
        status: 'compile_error',
        message: 'Failed to link against swap_ints(int *a, int *b) test harness.',
        compilerStdout: harnessCompile.stdout,
        compilerStderr: harnessCompile.stderr,
        stdout: '',
        stderr: '',
        exitCode: harnessCompile.exitCode,
        durationMs: Math.round(performance.now() - started),
        validationPassed: false,
        checkResults: [compileCheck],
      }
    }

    const testRun = await this.executeWasi(harnessCompile.wasm, '_ka_test.wasm')
    const lines = testRun.stdout.split('\n').map((l) => l.trim())
    const findResult = (prefix: string) => lines.find((l) => l.startsWith(`${prefix}=`)) ?? ''

    const cases = [
      {
        id: 'c-swap-basic',
        prefix: 'TEST_SWAP_BASIC',
        label: 'Test Case 1: swap_ints(10, 25) -> (25, 10)',
        expected: 'a=25 b=10',
      },
      {
        id: 'c-swap-neg',
        prefix: 'TEST_SWAP_NEG',
        label: 'Test Case 2: swap_ints(-7, 0) -> (0, -7)',
        expected: 'c=0 d=-7',
      },
      {
        id: 'c-swap-alias',
        prefix: 'TEST_SWAP_ALIAS',
        label: 'Test Case 3: Same-address aliasing swap_ints(&x, &x)',
        expected: 'x=42',
      },
      {
        id: 'c-swap-null',
        prefix: 'TEST_SWAP_NULL',
        label: 'Test Case 4: NULL pointer guard (no crash)',
        expected: 'y=99',
      },
    ]

    const checks: ValidationCheckResult[] = [compileCheck]
    for (const tc of cases) {
      const line = findResult(tc.prefix)
      const passed = testRun.exitCode === 0 && line.startsWith(`${tc.prefix}=PASS`)
      checks.push({
        checkId: tc.id,
        label: tc.label,
        status: passed ? 'passed' : 'failed',
        expected: tc.expected,
        actual: line || (testRun.stderr.trim() || `exitCode=${testRun.exitCode}`),
        message: passed
          ? 'Test case passed.'
          : testRun.exitCode !== 0
            ? 'Test harness trapped (possible NULL dereference).'
            : 'Output did not match expected swapped values.',
        durationMs: testRun.durationMs,
      })
    }

    const allPassed = checks.every((c) => c.status === 'passed')
    return {
      available: true,
      requestId: request.requestId,
      sessionId: request.sessionId,
      status: allPassed || testRun.exitCode === 0 ? 'completed' : 'runtime_error',
      message: allPassed
        ? 'All test cases passed.'
        : 'One or more test cases failed. Check Test Cases and Output for details.',
      compilerStdout: compile.stdout,
      compilerStderr: compile.stderr,
      stdout: testRun.stdout,
      stderr: testRun.stderr,
      exitCode: testRun.exitCode,
      durationMs: Math.round(performance.now() - started),
      validationPassed: allPassed,
      checkResults: checks,
    }
  }

  async destroySession(sessionId: string): Promise<void> {
    this.sessions.delete(sessionId)
    this.outputListeners.delete(sessionId)
    this.statusListeners.delete(sessionId)
  }

  private emitOutput(sessionId: string, chunk: string): void {
    this.outputListeners.get(sessionId)?.forEach((fn) => fn(chunk))
  }

  private async compileWithClang(
    args: string[],
    files: Record<string, string>,
  ): Promise<{
    ok: boolean
    wasm?: Uint8Array
    stdout: string
    stderr: string
    exitCode: number
    durationMs: number
  }> {
    const t0 = performance.now()
    const { commands, Exit } = await import('@yowasp/clang')
    const dec = new TextDecoder()
    let stdout = ''
    let stderr = ''
    const outName = args[args.length - 1]

    try {
      const outTree = await commands.clang(args, files, {
        stdout: (b) => {
          if (b) stdout += dec.decode(b)
        },
        stderr: (b) => {
          if (b) stderr += dec.decode(b)
        },
      })
      const raw = outTree?.[outName]
      const wasm = raw instanceof Uint8Array ? raw : undefined
      return {
        ok: Boolean(wasm),
        wasm,
        stdout,
        stderr,
        exitCode: wasm ? 0 : 1,
        durationMs: Math.round(performance.now() - t0),
      }
    } catch (err) {
      if (err instanceof Exit) {
        return {
          ok: false,
          stdout,
          stderr: stderr || `clang exited with code ${err.code}`,
          exitCode: err.code,
          durationMs: Math.round(performance.now() - t0),
        }
      }
      return {
        ok: false,
        stdout,
        stderr: err instanceof Error ? err.message : String(err),
        exitCode: 1,
        durationMs: Math.round(performance.now() - t0),
      }
    }
  }

  private async executeWasi(
    wasmBytes: Uint8Array,
    argv0: string,
  ): Promise<{ stdout: string; stderr: string; exitCode: number; durationMs: number }> {
    const t0 = performance.now()
    const { ConsoleStdout, File, OpenFile, PreopenDirectory, WASI } = await import(
      '@bjorn3/browser_wasi_shim'
    )

    let stdout = ''
    let stderr = ''
    const wasi = new WASI(
      [argv0],
      [],
      [
        new OpenFile(new File([])),
        ConsoleStdout.lineBuffered((line) => {
          stdout += `${line}\n`
        }),
        ConsoleStdout.lineBuffered((line) => {
          stderr += `${line}\n`
        }),
        new PreopenDirectory('/', new Map()),
      ],
    )

    try {
      const mod = await WebAssembly.compile(wasmBytes as BufferSource)
      const inst = await WebAssembly.instantiate(mod, {
        wasi_snapshot_preview1: wasi.wasiImport,
      })
      const exitCode = wasi.start(inst as unknown as { exports: { memory: WebAssembly.Memory; _start: () => unknown } })
      return {
        stdout,
        stderr,
        exitCode,
        durationMs: Math.round(performance.now() - t0),
      }
    } catch (err) {
      return {
        stdout,
        stderr: `${stderr}${err instanceof Error ? err.message : String(err)}`.trim(),
        exitCode: 139,
        durationMs: Math.round(performance.now() - t0),
      }
    }
  }
}
