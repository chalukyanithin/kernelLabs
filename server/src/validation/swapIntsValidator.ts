import { buildCheck, type ProblemValidator, type ValidatorContext } from './validatorTypes.js'

const HARNESS_C = String.raw`#undef main
#include <stdio.h>

extern void swap_ints(int *a, int *b);

int main(void) {
    int a = 10, b = 25;
    swap_ints(&a, &b);
    printf("TEST_SWAP_BASIC=%s (a=%d b=%d)\n", (a == 25 && b == 10) ? "PASS" : "FAIL", a, b);

    int c = -7, d = 0;
    swap_ints(&c, &d);
    printf("TEST_SWAP_NEG=%s (c=%d d=%d)\n", (c == 0 && d == -7) ? "PASS" : "FAIL", c, d);

    int x = 42;
    swap_ints(&x, &x);
    printf("TEST_SWAP_ALIAS=%s (x=%d)\n", (x == 42) ? "PASS" : "FAIL", x);

    int y = 99;
    swap_ints(NULL, &y);
    swap_ints(&y, NULL);
    printf("TEST_SWAP_NULL=%s (y=%d)\n", (y == 99) ? "PASS" : "FAIL", y);
    return 0;
}
`

export class SwapIntsValidator implements ProblemValidator {
  readonly problemSlug = 'c-pointer-swap'

  async validate(ctx: ValidatorContext) {
    const checks = []
    const { containerId } = ctx

    checks.push(
      buildCheck(
        'c-swap-compile',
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

    if (ctx.compileResult.exitCode !== 0) {
      return {
        requestId: ctx.requestId,
        sessionId: ctx.session.sessionId,
        status: 'compile_error' as const,
        message: 'Compilation failed. Fix compiler diagnostics and re-submit.',
        compilerStdout: ctx.compileResult.stdout,
        compilerStderr: ctx.compileResult.stderr,
        stdout: '',
        stderr: '',
        exitCode: ctx.compileResult.exitCode,
        durationMs: ctx.compileResult.durationMs,
        validationPassed: false,
        checkResults: checks,
      }
    }

    const harnessB64 = Buffer.from(HARNESS_C, 'utf8').toString('base64')
    const harnessCmd = [
      `echo "${harnessB64}" | base64 -d > /workspace/_ka_harness.c`,
      `gcc -Wall -Wextra -Werror -O0 -Dmain=ka_user_main /workspace/main.c /workspace/_ka_harness.c -o /workspace/_ka_test`,
      `/workspace/_ka_test`,
    ].join(' && ')

    const testRes = await ctx.provider.execCommand(containerId, ['sh', '-c', harnessCmd], {
      timeoutMs: ctx.config.executionTimeoutMs,
      maxOutputBytes: ctx.config.maxOutputBytes,
      signal: ctx.signal,
    })

    const lines = testRes.stdout.split('\n').map((l) => l.trim())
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

    for (const tc of cases) {
      const line = findResult(tc.prefix)
      const passed =
        !testRes.timedOut && testRes.exitCode === 0 && line.startsWith(`${tc.prefix}=PASS`)
      checks.push(
        buildCheck(
          tc.id,
          tc.label,
          passed ? 'passed' : 'failed',
          tc.expected,
          line || (testRes.stderr ? testRes.stderr.trim().slice(0, 140) : `exitCode=${testRes.exitCode}`),
          passed
            ? 'Test case passed.'
            : testRes.exitCode !== 0
              ? 'Test harness crashed or failed to link swap_ints(int *a, int *b).'
              : 'Output did not match expected swapped values.',
          testRes.durationMs,
        ),
      )
    }

    const allPassed = checks.every((c) => c.status === 'passed')
    return {
      requestId: ctx.requestId,
      sessionId: ctx.session.sessionId,
      status: testRes.timedOut ? ('time_limit_exceeded' as const) : ('completed' as const),
      message: allPassed
        ? 'All test cases passed.'
        : 'One or more test cases failed. Check Test Cases and Output for details.',
      compilerStdout: ctx.compileResult.stdout,
      compilerStderr: ctx.compileResult.stderr,
      stdout: testRes.stdout,
      stderr: testRes.stderr,
      exitCode: testRes.exitCode,
      durationMs: testRes.durationMs,
      validationPassed: allPassed,
      checkResults: checks,
    }
  }
}
