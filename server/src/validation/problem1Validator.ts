import { buildCheck, type ProblemValidator, type ValidatorContext } from './validatorTypes.js'

export class Problem1Validator implements ProblemValidator {
  readonly problemSlug = 'your-first-system-call'

  async validate(ctx: ValidatorContext) {
    const checks = []
    const { containerId } = ctx

    checks.push(
      buildCheck(
        'p1-compile',
        'Compiles cleanly with GCC (-Wall -Wextra -Werror)',
        ctx.compileResult.exitCode === 0 ? 'passed' : 'failed',
        'exitCode = 0',
        `exitCode = ${ctx.compileResult.exitCode}`,
        ctx.compileResult.exitCode === 0
          ? 'Compiled without warnings or errors.'
          : 'Compilation failed.',
        ctx.compileResult.durationMs,
      ),
    )

    // Behavioral execution with trusted PID observation and LD_PRELOAD stdio audit
    const runRes = await ctx.provider.execCommand(
      containerId,
      [
        'sh',
        '-c',
        'rm -f /tmp/ka_audit_1.log && echo "TRUSTED_PID=$$" && KA_AUDIT_FILE=/tmp/ka_audit_1.log LD_PRELOAD=/usr/local/lib/libka_audit.so /workspace/solution; EC=$?; echo "EXIT=$EC"; echo "---AUDIT---"; cat /tmp/ka_audit_1.log 2>/dev/null || echo "AUDIT_UNAVAILABLE"',
      ],
      {
        timeoutMs: ctx.config.executionTimeoutMs,
        maxOutputBytes: ctx.config.maxOutputBytes,
        signal: ctx.signal,
      },
    )

    // Note: above uses `;` rather than `exec` so we can capture EC and audit log;
    // Wait: if we don't `exec`, child gets a new PID! Instead, run a wrapper subshell that prints its own $$ and execs:
    // `( echo "TRUSTED_PID=$$"; ... exec ... )` or let sh run `sh -c 'echo "TRUSTED_PID=$$"; exec env ... /workspace/solution'`
    // Let's use two clean commands: one for exact PID via `exec`, and one for audit log!
    const execPidRes = await ctx.provider.execCommand(
      containerId,
      ['sh', '-c', 'echo "TRUSTED_PID=$$"; exec /workspace/solution'],
      {
        timeoutMs: ctx.config.executionTimeoutMs,
        maxOutputBytes: ctx.config.maxOutputBytes,
        signal: ctx.signal,
      },
    )

    const execLines = execPidRes.stdout.split('\n').map((l) => l.trim()).filter(Boolean)
    const trustedLine = execLines.find((l) => l.startsWith('TRUSTED_PID='))
    const actualLine = execLines.find((l) => /^PID=\d+$/.test(l))
    const trustedPid = trustedLine ? trustedLine.slice('TRUSTED_PID='.length) : null
    const actualPid = actualLine ? actualLine.slice('PID='.length) : null
    const pidMatches =
      !execPidRes.timedOut &&
      execPidRes.exitCode === 0 &&
      trustedPid !== null &&
      actualPid !== null &&
      trustedPid === actualPid &&
      execLines.filter((l) => !l.startsWith('TRUSTED_PID=')).length === 1

    checks.push(
      buildCheck(
        'p1-pid-behavior',
        'Reported PID matches actual executed kernel process PID',
        pidMatches ? 'passed' : 'failed',
        trustedPid ? `PID=${trustedPid} (exit 0)` : 'PID=<executed_pid> (exit 0)',
        actualLine ? `${actualLine} (exit ${execPidRes.exitCode})` : `stdout="${execPidRes.stdout.trim()}" (exit ${execPidRes.exitCode})`,
        pidMatches
          ? `Observed PID=${actualPid} matches the executed process PID.`
          : 'Output did not match exact PID=<pid> for the executed process.',
        execPidRes.durationMs,
      ),
    )

    const auditText = runRes.stdout.split('---AUDIT---\n')[1] ?? ''
    // Check if libka_audit.so exists in the container
    const libCheck = await ctx.provider.execCommand(
      containerId,
      ['test', '-f', '/usr/local/lib/libka_audit.so'],
      { timeoutMs: 2000, maxOutputBytes: 256, signal: ctx.signal },
    )
    const auditLibPresent = libCheck.exitCode === 0
    const stdioCalls = auditText
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.startsWith('STDIO_WRITE'))

    checks.push(
      buildCheck(
        'p1-no-stdio-runtime',
        'No stdio output wrappers (printf/puts/fwrite) executed at runtime',
        !auditLibPresent ? 'unavailable' : stdioCalls.length === 0 ? 'passed' : 'failed',
        '0 stdio output wrapper calls',
        !auditLibPresent
          ? 'libka_audit.so not present in sandbox'
          : `${stdioCalls.length} stdio wrapper calls`,
        !auditLibPresent
          ? 'Runtime stdio audit library unavailable.'
          : stdioCalls.length === 0
            ? 'Confirmed zero printf/fprintf(stdout)/puts/fwrite(stdout) calls at runtime.'
            : `Detected forbidden stdio wrapper call(s): ${stdioCalls.join(', ')}`,
      ),
    )

    // Static binary restriction check (clearly distinguished from behavioral checks)
    const nmRes = await ctx.provider.execCommand(
      containerId,
      ['nm', '-u', '/workspace/solution'],
      { timeoutMs: 2000, maxOutputBytes: 16384, signal: ctx.signal },
    )
    const symbols = nmRes.stdout
      .split('\n')
      .map((l) => l.trim().replace(/^U\s+/, '').split('@')[0])
      .filter(Boolean)
    const hasSyscall = symbols.includes('syscall')

    checks.push(
      buildCheck(
        'p1-syscall-restriction',
        'Static restriction: binary links syscall(2)',
        hasSyscall ? 'passed' : 'failed',
        'Imports syscall',
        `syscall=${hasSyscall}`,
        hasSyscall
          ? 'Binary links syscall(2) per challenge restriction.'
          : 'Binary does not link syscall(). Use syscall(SYS_getpid) and syscall(SYS_write, ...).',
        nmRes.durationMs,
      ),
    )

    const allPassed = checks.every((c) => c.status === 'passed')
    return {
      requestId: ctx.requestId,
      sessionId: ctx.session.sessionId,
      status: execPidRes.timedOut ? ('time_limit_exceeded' as const) : ('completed' as const),
      message: allPassed
        ? 'All validation checks passed.'
        : 'One or more validation checks failed.',
      compilerStdout: ctx.compileResult.stdout,
      compilerStderr: ctx.compileResult.stderr,
      stdout: execLines.filter((l) => !l.startsWith('TRUSTED_PID=')).join('\n'),
      stderr: execPidRes.stderr,
      exitCode: execPidRes.exitCode,
      durationMs: execPidRes.durationMs,
      validationPassed: allPassed,
      checkResults: checks,
    }
  }
}
