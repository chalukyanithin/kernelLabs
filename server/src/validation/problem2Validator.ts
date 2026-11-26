import { buildCheck, type ProblemValidator, type ValidatorContext } from './validatorTypes.js'

export class Problem2Validator implements ProblemValidator {
  readonly problemSlug = 'create-a-child-process'

  async validate(ctx: ValidatorContext) {
    const checks = []
    const { containerId } = ctx

    checks.push(
      buildCheck(
        'p2-compile',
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

    const runRes = await ctx.provider.execCommand(
      containerId,
      [
        'sh',
        '-c',
        'rm -f /tmp/ka_audit_2.log; touch /tmp/ka_audit_2.log; echo "TRUSTED_PARENT_PID=$$"; KA_AUDIT_FILE=/tmp/ka_audit_2.log LD_PRELOAD=/usr/local/lib/libka_audit.so /workspace/solution; EC=$?; echo "EXIT=$EC"; echo "---AUDIT---"; cat /tmp/ka_audit_2.log',
      ],
      {
        timeoutMs: ctx.config.executionTimeoutMs,
        maxOutputBytes: ctx.config.maxOutputBytes,
        signal: ctx.signal,
      },
    )

    const [preAudit = '', auditSection = ''] = runRes.stdout.split('---AUDIT---\n')
    const exitMatch = preAudit.match(/EXIT=(\d+)/)
    const progExit = exitMatch ? Number.parseInt(exitMatch[1], 10) : runRes.exitCode

    // Parse trusted fork/waitpid audit events
    const forkMatch = auditSection.match(/FORK parent=(\d+) child=(\d+)/)
    const waitMatch = auditSection.match(/WAITPID caller=(\d+) reaped=(\d+) exited=(\d+) code=(\d+)/)

    const auditedParent = forkMatch ? Number.parseInt(forkMatch[1], 10) : NaN
    const auditedChild = forkMatch ? Number.parseInt(forkMatch[2], 10) : NaN
    const waitedCaller = waitMatch ? Number.parseInt(waitMatch[1], 10) : NaN
    const waitedChild = waitMatch ? Number.parseInt(waitMatch[2], 10) : NaN
    const waitedExited = waitMatch ? waitMatch[3] === '1' : false
    const waitedCode = waitMatch ? Number.parseInt(waitMatch[4], 10) : NaN

    const behaviorOk =
      auditLibPresent &&
      forkMatch !== null &&
      waitMatch !== null &&
      auditedChild !== auditedParent &&
      waitedCaller === auditedParent &&
      waitedChild === auditedChild &&
      waitedExited &&
      waitedCode === 42 &&
      progExit === 0

    checks.push(
      buildCheck(
        'p2-fork-wait-behavior',
        'Trusted observation: child forked, exited with 42, and reaped by parent',
        !auditLibPresent ? 'unavailable' : behaviorOk ? 'passed' : 'failed',
        'fork() spawns child, child exits 42, parent reaps child via wait/waitpid',
        !auditLibPresent
          ? 'libka_audit.so missing'
          : forkMatch && waitMatch
            ? `FORK(${auditedParent}->${auditedChild}), WAITPID(reaped=${waitedChild}, code=${waitedCode})`
            : 'No fork/waitpid events observed',
        !auditLibPresent
          ? 'Trusted process audit library unavailable.'
          : behaviorOk
            ? `Observed parent ${auditedParent} fork child ${auditedChild} and reap exit status 42.`
            : 'Program did not perform genuine fork() + waitpid() reaping with child exit status 42.',
        runRes.durationMs,
      ),
    )

    // Verify user stdout matches the actually observed PIDs
    const childOut = preAudit.match(/child:\s*pid=(\d+)\s+ppid=(\d+)/)
    const parentOut = preAudit.match(/parent:\s*reaped child=(\d+)\s+exit=(\d+)/)
    const stdoutConsistent =
      behaviorOk &&
      childOut !== null &&
      parentOut !== null &&
      Number.parseInt(childOut[1], 10) === auditedChild &&
      Number.parseInt(childOut[2], 10) === auditedParent &&
      Number.parseInt(parentOut[1], 10) === auditedChild &&
      Number.parseInt(parentOut[2], 10) === 42

    checks.push(
      buildCheck(
        'p2-stdout-consistency',
        'Program output matches observed parent and child PIDs',
        stdoutConsistent ? 'passed' : 'failed',
        `child: pid=${auditedChild || '<C>'} ppid=${auditedParent || '<P>'} and parent: reaped child=${auditedChild || '<C>'} exit=42`,
        childOut && parentOut
          ? `child pid=${childOut[1]} ppid=${childOut[2]}, reaped=${parentOut[1]} exit=${parentOut[2]}`
          : 'Expected child/parent PID output not found',
        stdoutConsistent
          ? 'Reported PIDs match the kernel-assigned parent and child PIDs.'
          : 'Reported PIDs did not match the observed parent/child processes.',
        runRes.durationMs,
      ),
    )

    const psAfter = await ctx.provider.execCommand(
      containerId,
      ['ps', '-u', '10001', '-o', 'pid=,stat=,comm='],
      { timeoutMs: 2000, maxOutputBytes: 8192, signal: ctx.signal },
    )
    const lingering = psAfter.stdout
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.includes('solution') || /\sZ/.test(l))

    checks.push(
      buildCheck(
        'p2-no-lingering',
        'No remaining child or zombie processes after completion',
        lingering.length === 0 ? 'passed' : 'failed',
        '0 lingering child/zombie processes',
        `${lingering.length} lingering processes`,
        lingering.length === 0
          ? 'Process table clean after completion.'
          : `Lingering processes observed: ${lingering.join('; ')}`,
        psAfter.durationMs,
      ),
    )

    const cleanStdout = preAudit
      .split('\n')
      .filter((l) => !l.startsWith('TRUSTED_PARENT_PID=') && !l.startsWith('EXIT='))
      .join('\n')
      .trim()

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
      stdout: cleanStdout,
      stderr: runRes.stderr,
      exitCode: progExit,
      durationMs: runRes.durationMs,
      validationPassed: allPassed,
      checkResults: checks,
    }
  }
}
