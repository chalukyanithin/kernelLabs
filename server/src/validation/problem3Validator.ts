import { buildCheck, type ProblemValidator, type ValidatorContext } from './validatorTypes.js'

const PROBE_SCRIPT = `
rm -f /tmp/ka_audit_3.log /tmp/ka_out /tmp/ka_err
touch /tmp/ka_audit_3.log
KA_AUDIT_FILE=/tmp/ka_audit_3.log LD_PRELOAD=/usr/local/lib/libka_audit.so /workspace/solution >/tmp/ka_out 2>/tmp/ka_err &
SPID=$!
ZOMBIE_SEEN=0
for i in 1 2 3 4 5 6 7 8 9 10; do
  if ! kill -0 "$SPID" 2>/dev/null; then
    break
  fi
  if ps -eo pid=,ppid=,stat= | awk -v p="$SPID" '$2 == p && $3 ~ /^Z/ { found=1 } END { exit !found }'; then
    ZOMBIE_SEEN=$((ZOMBIE_SEEN + 1))
  fi
  sleep 0.15
done
wait "$SPID"
EC=$?
echo "EXIT=$EC"
echo "SPID=$SPID"
echo "ZOMBIE_SEEN=$ZOMBIE_SEEN"
echo "---AUDIT---"
cat /tmp/ka_audit_3.log
echo "---OUT---"
cat /tmp/ka_out
echo "---ERR---"
cat /tmp/ka_err
rm -f /tmp/ka_audit_3.log /tmp/ka_out /tmp/ka_err
`

export class Problem3Validator implements ProblemValidator {
  readonly problemSlug = 'the-zombie-process'

  async validate(ctx: ValidatorContext) {
    const checks = []
    const { containerId } = ctx

    checks.push(
      buildCheck(
        'p3-compile',
        'Compiles cleanly with GCC (-Wall -Wextra -Werror)',
        ctx.compileResult.exitCode === 0 ? 'passed' : 'failed',
        'exitCode = 0',
        `exitCode = ${ctx.compileResult.exitCode}`,
        ctx.compileResult.exitCode === 0 ? 'Compiled cleanly.' : 'Compilation failed.',
        ctx.compileResult.durationMs,
      ),
    )

    const libCheck = await ctx.provider.execCommand(
      containerId,
      ['test', '-f', '/usr/local/lib/libka_audit.so'],
      { timeoutMs: 2000, maxOutputBytes: 256, signal: ctx.signal },
    )
    const auditLibPresent = libCheck.exitCode === 0

    const probeRes = await ctx.provider.execCommand(
      containerId,
      ['sh', '-c', PROBE_SCRIPT],
      {
        timeoutMs: ctx.config.executionTimeoutMs,
        maxOutputBytes: ctx.config.maxOutputBytes,
        signal: ctx.signal,
      },
    )

    const raw = probeRes.stdout
    const exitMatch = raw.match(/EXIT=(\d+)/)
    const spidMatch = raw.match(/SPID=(\d+)/)
    const zombieMatch = raw.match(/ZOMBIE_SEEN=(\d+)/)

    const progExit = exitMatch ? Number.parseInt(exitMatch[1], 10) : probeRes.exitCode
    const spid = spidMatch ? Number.parseInt(spidMatch[1], 10) : NaN
    const zombieSeen = zombieMatch ? Number.parseInt(zombieMatch[1], 10) : 0

    const auditSection = raw.split('---AUDIT---\n')[1]?.split('---OUT---')[0] ?? ''
    const outSection = raw.split('---OUT---\n')[1]?.split('---ERR---')[0] ?? ''
    const errSection = raw.split('---ERR---\n')[1] ?? ''

    const forkMatch = auditSection.match(/FORK parent=(\d+) child=(\d+)/)
    const waitMatch = auditSection.match(/WAITPID caller=(\d+) reaped=(\d+) exited=(\d+) code=(\d+)/)

    const auditedParent = forkMatch ? Number.parseInt(forkMatch[1], 10) : NaN
    const auditedChild = forkMatch ? Number.parseInt(forkMatch[2], 10) : NaN
    const waitedCaller = waitMatch ? Number.parseInt(waitMatch[1], 10) : NaN
    const waitedChild = waitMatch ? Number.parseInt(waitMatch[2], 10) : NaN
    const waitedCode = waitMatch ? Number.parseInt(waitMatch[4], 10) : NaN

    const forkAndReapObserved =
      auditLibPresent &&
      forkMatch !== null &&
      waitMatch !== null &&
      auditedParent === spid &&
      waitedCaller === auditedParent &&
      waitedChild === auditedChild &&
      waitedCode === 0

    checks.push(
      buildCheck(
        'p3-fork-reap-audit',
        'Trusted observation: child forked and reaped by parent via wait/waitpid',
        !auditLibPresent ? 'unavailable' : forkAndReapObserved ? 'passed' : 'failed',
        'FORK and matching WAITPID (exit=0) observed on submitted process',
        !auditLibPresent
          ? 'libka_audit.so missing'
          : forkMatch && waitMatch
            ? `FORK(${auditedParent}->${auditedChild}), WAITPID(reaped=${waitedChild}, code=${waitedCode})`
            : forkMatch
              ? `FORK(${auditedParent}->${auditedChild}), NO WAITPID observed`
              : 'No FORK or WAITPID observed',
        !auditLibPresent
          ? 'Trusted process audit library unavailable.'
          : forkAndReapObserved
            ? `Observed parent ${auditedParent} fork child ${auditedChild} and reap it cleanly.`
            : 'Parent did not fork and reap its child using wait() or waitpid().',
        probeRes.durationMs,
      ),
    )

    const noPersistentZombie = !probeRes.timedOut && zombieSeen === 0
    checks.push(
      buildCheck(
        'p3-no-zombie',
        'No persistent Z-state (defunct) child while parent is alive',
        noPersistentZombie ? 'passed' : 'failed',
        '0 zombie observations across parent lifetime polls',
        `${zombieSeen} poll(s) observed Z-state child`,
        noPersistentZombie
          ? 'Child was reaped before parent continued; zero persistent zombies observed.'
          : 'Child remained in Z (zombie) state while parent was alive. Reap immediately with wait()/waitpid().',
        probeRes.durationMs,
      ),
    )

    const childExitMatch = outSection.match(/child \(pid=(\d+)\): exiting/)
    const reapedMatch = outSection.match(/parent \(pid=(\d+)\): reaped child pid=(\d+) \(exit=(\d+)\)/)
    const outputValid =
      forkAndReapObserved &&
      progExit === 0 &&
      childExitMatch !== null &&
      reapedMatch !== null &&
      Number.parseInt(childExitMatch[1], 10) === auditedChild &&
      Number.parseInt(reapedMatch[1], 10) === auditedParent &&
      Number.parseInt(reapedMatch[2], 10) === auditedChild &&
      reapedMatch[3] === '0'

    checks.push(
      buildCheck(
        'p3-reaped-output',
        'Parent logs actual reaped child PID and exit status 0',
        outputValid ? 'passed' : 'failed',
        `child (pid=${auditedChild || 'C'}): exiting + parent (pid=${auditedParent || 'P'}): reaped child pid=${auditedChild || 'C'} (exit=0)`,
        outSection.trim() || '(empty stdout)',
        outputValid
          ? `Parent ${auditedParent} logged reaping of child ${auditedChild} (exit=0).`
          : 'Expected reaping log matching the observed PIDs was not produced.',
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
