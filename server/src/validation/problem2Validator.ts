import { buildCheck, type ProblemValidator, type ValidatorContext } from './validatorTypes.js'

export class Problem2Validator implements ProblemValidator {
  readonly problemSlug = 'create-a-child-process'

  async validate(ctx: ValidatorContext) {
    const checks = []
    const containerId = ctx.session.containerId!

    checks.push(
      buildCheck(
        'p2-compile',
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
      symbols.includes('waitpid') || symbols.includes('wait') || symbols.includes('waitid')

    checks.push(
      buildCheck(
        'p2-symbols',
        'Uses fork(2) and wait/waitpid(2)',
        hasFork && hasWait,
        'Imports fork and wait/waitpid',
        `fork=${hasFork}, wait/waitpid=${hasWait}`,
        hasFork && hasWait
          ? 'Binary imports fork() and wait/waitpid().'
          : 'Binary must call fork() and wait()/waitpid().',
        nmRes.durationMs,
      ),
    )

    const runRes = await ctx.provider.execCommand(
      containerId,
      ['sh', '-c', 'echo "PARENT_PID=$$"; exec /workspace/solution'],
      { timeoutMs: ctx.config.executionTimeoutMs, maxOutputBytes: ctx.config.maxOutputBytes },
    )

    const lines = runRes.stdout.split('\n').map((l) => l.trim()).filter(Boolean)
    const parentLine = lines.find((l) => l.startsWith('PARENT_PID='))
    const parentPid = parentLine ? Number.parseInt(parentLine.slice('PARENT_PID='.length), 10) : NaN

    const childMatch = runRes.stdout.match(/child:\s*pid=(\d+)\s+ppid=(\d+)/)
    const reapedMatch = runRes.stdout.match(/parent:\s*reaped child=(\d+)\s+exit=(\d+)/)

    const childPid = childMatch ? Number.parseInt(childMatch[1], 10) : NaN
    const childPpid = childMatch ? Number.parseInt(childMatch[2], 10) : NaN
    const reapedPid = reapedMatch ? Number.parseInt(reapedMatch[1], 10) : NaN
    const exitVal = reapedMatch ? Number.parseInt(reapedMatch[2], 10) : NaN

    const pidHierarchyOk =
      runRes.exitCode === 0 &&
      Number.isFinite(parentPid) &&
      Number.isFinite(childPid) &&
      childPpid === parentPid &&
      childPid !== parentPid &&
      reapedPid === childPid &&
      exitVal === 42

    checks.push(
      buildCheck(
        'p2-pid-hierarchy',
        'Parent-child PID relationship and exit status 42 verified',
        pidHierarchyOk,
        `child ppid=${parentPid || '<parent>'}, distinct child pid, reaped exit=42`,
        childMatch && reapedMatch
          ? `child pid=${childPid} ppid=${childPpid}, reaped=${reapedPid} exit=${exitVal}`
          : `stdout="${runRes.stdout.trim()}"`,
        pidHierarchyOk
          ? `Verified child PID ${childPid} spawned by parent ${parentPid} and reaped with exit=42.`
          : 'Missing or inconsistent parent/child PID or exit status 42.',
        runRes.durationMs,
      ),
    )

    const psAfter = await ctx.provider.execCommand(
      containerId,
      ['ps', '-u', '10001', '-o', 'pid=,stat=,comm='],
      { timeoutMs: 2000, maxOutputBytes: 8192 },
    )
    const lingering = psAfter.stdout
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.includes('solution') || /\sZ/.test(l))

    checks.push(
      buildCheck(
        'p2-no-lingering',
        'No remaining child or zombie processes after completion',
        lingering.length === 0,
        '0 lingering child/zombie processes',
        `${lingering.length} lingering processes`,
        lingering.length === 0
          ? 'Process table clean after completion.'
          : `Lingering processes observed: ${lingering.join('; ')}`,
        psAfter.durationMs,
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
      stdout: lines.filter((l) => !l.startsWith('PARENT_PID=')).join('\n'),
      stderr: runRes.stderr,
      exitCode: runRes.exitCode,
      durationMs: runRes.durationMs,
      validationPassed: allPassed,
      checkResults: checks,
    }
  }
}
