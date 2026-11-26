import { buildCheck, type ProblemValidator, type ValidatorContext } from './validatorTypes.js'

const PROBE_SCRIPT = `
/workspace/solution >/tmp/ka_out 2>/tmp/ka_err &
SPID=$!
sleep 0.6
PS_MID=$(ps -eo pid=,ppid=,stat=,comm= | awk -v p="$SPID" '$2 == p || $1 == p')
wait "$SPID"
EC=$?
echo "EXIT=$EC"
echo "---PS---"
printf "%s\\n" "$PS_MID"
echo "---OUT---"
cat /tmp/ka_out
echo "---ERR---"
cat /tmp/ka_err
rm -f /tmp/ka_out /tmp/ka_err
`

export class Problem3Validator implements ProblemValidator {
  readonly problemSlug = 'the-zombie-process'

  async validate(ctx: ValidatorContext) {
    const checks = []
    const containerId = ctx.session.containerId!

    checks.push(
      buildCheck(
        'p3-compile',
        'Compiles cleanly with GCC (-Wall -Wextra -Werror)',
        ctx.compileResult.exitCode === 0,
        'exitCode = 0',
        `exitCode = ${ctx.compileResult.exitCode}`,
        ctx.compileResult.exitCode === 0 ? 'Compiled cleanly.' : 'Compilation failed.',
        ctx.compileResult.durationMs,
      ),
    )

    const nmRes = await ctx.provider.execCommand(
      containerId,
      ['nm', '-u', '/workspace/solution'],
      { timeoutMs: 2000, maxOutputBytes: 16384 },
    )
    const symbols = nmRes.stdout
      .split('\n')
      .map((l) => l.trim().replace(/^U\s+/, '').split('@')[0])
      .filter(Boolean)

    const hasFork = symbols.includes('fork')
    const hasWait =
      symbols.includes('waitpid') ||
      symbols.includes('wait') ||
      symbols.includes('waitid') ||
      symbols.includes('wait4')

    checks.push(
      buildCheck(
        'p3-symbols',
        'Spawns child with fork(2) and reaps with wait/waitpid(2)',
        hasFork && hasWait,
        'Imports fork and wait/waitpid',
        `fork=${hasFork}, wait/waitpid=${hasWait}`,
        hasFork && hasWait
          ? 'Binary imports fork() and wait/waitpid().'
          : 'Binary must spawn a child with fork() and reap it with wait() or waitpid().',
        nmRes.durationMs,
      ),
    )

    const probeRes = await ctx.provider.execCommand(
      containerId,
      ['sh', '-c', PROBE_SCRIPT],
      { timeoutMs: ctx.config.executionTimeoutMs, maxOutputBytes: ctx.config.maxOutputBytes },
    )

    const raw = probeRes.stdout
    const exitMatch = raw.match(/EXIT=(\d+)/)
    const progExit = exitMatch ? Number.parseInt(exitMatch[1], 10) : probeRes.exitCode

    const psSection = raw.split('---PS---\n')[1]?.split('---OUT---')[0] ?? ''
    const outSection = raw.split('---OUT---\n')[1]?.split('---ERR---')[0] ?? ''
    const errSection = raw.split('---ERR---\n')[1] ?? ''

    const psLines = psSection
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
    const zombieLines = psLines.filter((line) => {
      const parts = line.split(/\s+/)
      const stat = parts[2] ?? ''
      return stat.startsWith('Z')
    })

    const noZombie = !probeRes.timedOut && zombieLines.length === 0
    checks.push(
      buildCheck(
        'p3-no-zombie',
        'No persistent Z-state (defunct) child while parent is alive',
        noZombie,
        '0 zombie (Z) children in process table during parent execution',
        zombieLines.length > 0
          ? `Observed zombie: ${zombieLines.join('; ')}`
          : '0 zombie processes observed',
        noZombie
          ? 'Child was reaped cleanly; no zombie entry lingered in the process table.'
          : 'Child process remained in Z (zombie) state while parent was alive. Reap the child with wait() or waitpid() before sleeping.',
        probeRes.durationMs,
      ),
    )

    const childExitMatch = outSection.match(/child \(pid=(\d+)\): exiting/)
    const reapedMatch = outSection.match(/parent \(pid=(\d+)\): reaped child pid=(\d+) \(exit=(\d+)\)/)
    const outputValid =
      progExit === 0 &&
      childExitMatch !== null &&
      reapedMatch !== null &&
      childExitMatch[1] === reapedMatch[2] &&
      reapedMatch[3] === '0'

    checks.push(
      buildCheck(
        'p3-reaped-output',
        'Parent logs reaped child PID and exit status 0',
        outputValid,
        'child (pid=X): exiting + parent (pid=Y): reaped child pid=X (exit=0)',
        outSection.trim() || '(empty stdout)',
        outputValid
          ? `Parent ${reapedMatch![1]} reaped child ${reapedMatch![2]} cleanly (exit=0).`
          : 'Expected parent/child reaping output was not observed.',
        probeRes.durationMs,
      ),
    )

    const allPassed = checks.every((c) => c.status === 'passed')
    return {
      requestId: ctx.requestId,
      sessionId: ctx.session.sessionId,
      status: probeRes.timedOut ? ('time_limit_exceeded' as const) : ('completed' as const),
      message: allPassed
        ? 'All validation checks passed.'
        : 'One or more validation checks failed.',
      compilerStdout: ctx.compileResult.stdout,
      compilerStderr: ctx.compileResult.stderr,
      stdout: outSection.trim(),
      stderr: errSection.trim(),
      exitCode: progExit,
      durationMs: probeRes.durationMs,
      validationPassed: allPassed,
      checkResults: checks,
    }
  }
}
