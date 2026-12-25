import { describe, expect, it } from 'vitest'
import { BrowserExecutionService } from '../services/browserExecutionService'

const VALID_SWAP = `#include <stdio.h>

void swap_ints(int *a, int *b) {
    if (a == NULL || b == NULL) return;
    int tmp = *a;
    *a = *b;
    *b = tmp;
}

int main(void) {
    int x = 10, y = 25;
    swap_ints(&x, &y);
    printf("x=%d y=%d\\n", x, y);
    return 0;
}
`

const BROKEN_SWAP = `#include <stdio.h>

void swap_ints(int *a, int *b) {
    *a = *b;
    *b = *a;
}

int main(void) {
    return 0;
}
`

describe('BrowserExecutionService (Clang/WASI)', () => {
  it('compiles and runs valid C pointer swap in-browser', async () => {
    const svc = new BrowserExecutionService()
    const session = await svc.createSession('c-pointer-swap')
    expect(session.state).toBe('ready')

    const run = await svc.runSourceFiles({
      requestId: 'r1',
      sessionId: session.sessionId,
      problemSlug: 'c-pointer-swap',
      entrypoint: 'main.c',
      files: [{ path: 'main.c', content: VALID_SWAP }],
    })
    expect(run.status).toBe('completed')
    expect(run.exitCode).toBe(0)
    expect(run.stdout).toContain('x=25 y=10')

    const sub = await svc.submitSolution({
      requestId: 's1',
      sessionId: session.sessionId,
      problemSlug: 'c-pointer-swap',
      entrypoint: 'main.c',
      files: [{ path: 'main.c', content: VALID_SWAP }],
    })
    expect(sub.validationPassed, JSON.stringify(sub)).toBe(true)
    expect(sub.checkResults).toHaveLength(5)
    expect(sub.checkResults?.every((c) => c.status === 'passed')).toBe(true)
  }, 30000)

  it('rejects broken swap_ints and reports validation_unavailable for Linux syscalls', async () => {
    const svc = new BrowserExecutionService()
    const session = await svc.createSession('c-pointer-swap')

    const badSub = await svc.submitSolution({
      requestId: 's2',
      sessionId: session.sessionId,
      problemSlug: 'c-pointer-swap',
      entrypoint: 'main.c',
      files: [{ path: 'main.c', content: BROKEN_SWAP }],
    })
    expect(badSub.validationPassed).toBe(false)

    const linuxRun = await svc.runSourceFiles({
      requestId: 'r3',
      sessionId: session.sessionId,
      problemSlug: 'your-first-system-call',
      entrypoint: 'main.c',
      files: [{ path: 'main.c', content: 'int main(void) { return 0; }' }],
    })
    expect(linuxRun.status).toBe('validation_unavailable')

    const linuxSub = await svc.submitSolution({
      requestId: 's3',
      sessionId: session.sessionId,
      problemSlug: 'your-first-system-call',
      entrypoint: 'main.c',
      files: [{ path: 'main.c', content: 'int main(void) { return 0; }' }],
    })
    expect(linuxSub.status).toBe('validation_unavailable')
    expect(linuxSub.validationPassed).toBe(false)
  }, 30000)
})
