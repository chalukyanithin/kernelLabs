import { buildCheck, type ProblemValidator, type ValidatorContext } from './validatorTypes.js'

export class Problem1Validator implements ProblemValidator {
  readonly problemSlug = 'your-first-system-call'

  async validate(ctx: ValidatorContext) {
    const checks = []
    const containerId = ctx.session.containerId!

    checks.push(
      buildCheck(
        'p1-compile',
        'Compiles cleanly with GCC (-Wall -Wextra -Werror)',
        ctx.compileResult.exitCode === 0,
        'exitCode = 0',
        `exitCode = ${ctx.compileResult.exitCode}`,
        ctx.compileResult.exitCode === 0
          ? 'Compiled without warnings or errors.'
          : 'Compilation failed.',
        ctx.compileResult.durationMs,
      ),
    )

    // Check imported symbols with nm -u to verify direct syscall() and no stdio output wrappers
    const nmRes = await ctx.provider.execCommand(
      containerId,
      ['nm', '-u', '/workspace/solution'],
      { timeoutMs: 2000, maxOutputBytes: 16384 },
    )
    const symbols = nmRes.stdout
      .split('\n')
      .map((l) => l.trim().replace(/^U\s+/, '').split('@')[0])
      .filter(Boolean)

    const hasSyscall = symbols.includes('syscall')
    const forbidden = ['printf', 'fprintf', 'puts', 'putchar', 'fwrite'].filter((fn) =>
      symbols.includes(fn),
    )
    const symbolsOk = hasSyscall && forbidden.length === 0

    checks.push(
      buildCheck(
        'p1-symbols',
        'Invokes syscall(2) without stdio output wrappers',
        symbolsOk,
        'Imports syscall; no printf/puts/fwrite',
        `syscall=${hasSyscall}, forbidden=[${forbidden.join(', ')}]`,
        symbolsOk
          ? 'Binary imports syscall(2) and avoids stdio output wrappers.'
          : !hasSyscall
            ? 'Binary does not import syscall(). Use syscall(SYS_getpid) and syscall(SYS_write, ...).'
            : `Forbidden stdio output wrapper(s) linked: ${forbidden.join(', ')}.`,
        nmRes.durationMs,
      ),
    )

    // Execute via sh -c 'echo "EXPECTED_PID=$$"; exec /workspace/solution'
    const runRes = await ctx.provider.execCommand(
      containerId,
      ['sh', '-c', 'echo "EXPECTED_PID=$$"; exec /workspace/solution'],
      { timeoutMs: ctx.config.executionTimeoutMs, maxOutputBytes: ctx.config.maxOutputBytes },
    )

    const lines = runRes.stdout.split('\n').map((l) => l.trim()).filter(Boolean)
    const expectedLine = lines.find((l) => l.startsWith('EXPECTED_PID='))
    const actualLine = lines.find((l) => /^PID=\d+$/.test(l))
    const expectedPid = expectedLine ? expectedLine.slice('EXPECTED_PID='.length) : null
    const actualPid = actualLine ? actualLine.slice('PID='.length) : null
    const pidMatches =
      runRes.exitCode === 0 && expectedPid !== null && actualPid !== null && expectedPid === actualPid

    checks.push(
      buildCheck(
        'p1-pid-match',
        'Reported PID matches actual executed process PID',
        pidMatches,
        expectedPid ? `PID=${expectedPid} (exit 0)` : 'PID=<executed_pid> (exit 0)',
        actualLine ? `${actualLine} (exit ${runRes.exitCode})` : `stdout="${runRes.stdout.trim()}" (exit ${runRes.exitCode})`,
        pidMatches
          ? `Observed PID=${actualPid} matches the executed process PID.`
          : 'Output did not match PID=<pid> for the executed process.',
        runRes.durationMs,
      ),
    )

    const allPassed = checks.every((c) => c.status === 'passed')
    return {
      requestId: ctx.requestId,
      sessionId: ctx.session.sessionId,
      status: runRes.timedOut ? ('time_limit_exceeded' as const) : ('completed' as const),
      message: allPassed
        ? 'All validation checks passed.'
        : 'One or more validation checks failed.',
      compilerStdout: ctx.compileResult.stdout,
      compilerStderr: ctx.compileResult.stderr,
      stdout: lines.filter((l) => !l.startsWith('EXPECTED_PID=')).join('\n'),
      stderr: runRes.stderr,
      exitCode: runRes.exitCode,
      durationMs: runRes.durationMs,
      validationPassed: allPassed,
      checkResults: checks,
    }
  }
}
