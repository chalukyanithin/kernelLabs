import { execFileSync } from 'node:child_process'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildApp, type AppContext } from '../src/app.js'
import { loadConfig } from '../src/config/env.js'
import { DockerContainerProvider } from '../src/containers/dockerContainerProvider.js'

function assertDockerSandboxReady(): void {
  const config = loadConfig()
  try {
    execFileSync('docker', ['info', '--format', '{{.ServerVersion}}'], { stdio: 'pipe' })
  } catch (err) {
    throw new Error(
      `Docker daemon is required for integration tests but is not reachable: ${
        err instanceof Error ? err.message : String(err)
      }`,
    )
  }

  try {
    execFileSync('docker', ['image', 'inspect', config.dockerImage], { stdio: 'pipe' })
  } catch {
    throw new Error(
      `Required Docker sandbox image '${config.dockerImage}' is not built. Run: docker build -t ${config.dockerImage} -f server/docker/Dockerfile server/docker`,
    )
  }
}

const P1_REFERENCE = `#define _GNU_SOURCE
#include <errno.h>
#include <stdio.h>
#include <sys/syscall.h>
#include <unistd.h>

int main(void) {
    long pid = syscall(SYS_getpid);
    char buf[64];
    int len = snprintf(buf, sizeof(buf), "PID=%ld\\n", pid);
    if (len < 0 || (size_t)len >= sizeof(buf)) return 1;
    size_t written = 0;
    while (written < (size_t)len) {
        ssize_t n = syscall(SYS_write, STDOUT_FILENO, buf + written, (size_t)len - written);
        if (n < 0) {
            if (errno == EINTR) continue;
            return 1;
        }
        written += (size_t)n;
    }
    return 0;
}
`

const P2_REFERENCE = `#include <stdio.h>
#include <stdlib.h>
#include <sys/wait.h>
#include <unistd.h>

int main(void) {
    fflush(NULL);
    pid_t pid = fork();
    if (pid < 0) return 1;
    if (pid == 0) {
        printf("child: pid=%d ppid=%d\\n", getpid(), getppid());
        fflush(stdout);
        _exit(42);
    }
    int status = 0;
    if (waitpid(pid, &status, 0) < 0) return 1;
    if (WIFEXITED(status)) {
        printf("parent: reaped child=%d exit=%d\\n", pid, WEXITSTATUS(status));
    }
    return 0;
}
`

const P3_BROKEN_STARTER = `#include <stdio.h>
#include <sys/types.h>
#include <unistd.h>

int main(void) {
    pid_t pid = fork();
    if (pid < 0) return 1;
    if (pid == 0) {
        printf("child (pid=%d): exiting\\n", getpid());
        fflush(stdout);
        _exit(0);
    }
    printf("parent (pid=%d): spawned child pid=%d\\n", getpid(), pid);
    fflush(stdout);
    sleep(3);
    printf("parent (pid=%d): finished\\n", getpid());
    return 0;
}
`

const P3_REFERENCE = `#include <errno.h>
#include <stdio.h>
#include <sys/types.h>
#include <sys/wait.h>
#include <unistd.h>

int main(void) {
    pid_t pid = fork();
    if (pid < 0) return 1;
    if (pid == 0) {
        printf("child (pid=%d): exiting\\n", getpid());
        fflush(stdout);
        _exit(0);
    }
    printf("parent (pid=%d): spawned child pid=%d\\n", getpid(), pid);
    fflush(stdout);
    int status = 0;
    pid_t reaped;
    do {
        reaped = waitpid(pid, &status, 0);
    } while (reaped == -1 && errno == EINTR);
    if (reaped < 0) return 1;
    if (WIFEXITED(status)) {
        printf("parent (pid=%d): reaped child pid=%d (exit=%d)\\n",
               getpid(), reaped, WEXITSTATUS(status));
    }
    sleep(1);
    printf("parent (pid=%d): finished\\n", getpid());
    return 0;
}
`

describe('Mandatory Docker Integration Suite', () => {
  const config = { ...loadConfig(), executionTimeoutMs: 3500, submissionTotalTimeoutMs: 12000 }
  let provider: DockerContainerProvider
  let ctx: AppContext

  beforeAll(async () => {
    assertDockerSandboxReady()
    provider = new DockerContainerProvider(config)
    ctx = await buildApp(config, provider)
    await ctx.sessionManager.reconcileOrphans()
  })

  afterAll(async () => {
    if (ctx) {
      await ctx.sessionManager.destroyAll()
      await ctx.app.close()
    }
    if (provider) {
      await provider.reconcileOrphans(new Set())
      const remaining = execFileSync(
        'docker',
        ['ps', '-a', '--filter', 'label=kernelarena.managed=true', '--format', '{{.ID}}'],
        { encoding: 'utf8' },
      ).trim()
      expect(remaining).toBe('')
    }
  })

  async function withSession(
    problemSlug: string,
    fn: (sessionId: string, secret: string) => Promise<void>,
  ) {
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/sessions',
      headers: { 'x-ka-dev-token': config.authToken },
      payload: { problemSlug },
    })
    expect(res.statusCode).toBe(201)
    const { session, sessionSecret } = res.json() as {
      session: { sessionId: string }
      sessionSecret: string
    }
    try {
      await fn(session.sessionId, sessionSecret)
    } finally {
      await ctx.app.inject({
        method: 'DELETE',
        url: `/api/v1/sessions/${session.sessionId}`,
        headers: { 'x-ka-dev-token': config.authToken, 'x-ka-session-secret': sessionSecret },
      })
    }
  }

  it('validates Problem 1 reference pass and printf/hardcoded-PID failures', async () => {
    await withSession('your-first-system-call', async (sid, secret) => {
      const passRes = await ctx.app.inject({
        method: 'POST',
        url: `/api/v1/sessions/${sid}/submit`,
        headers: { 'x-ka-dev-token': config.authToken, 'x-ka-session-secret': secret },
        payload: {
          requestId: 'p1-pass',
          problemSlug: 'your-first-system-call',
          entrypoint: 'main.c',
          files: [{ path: 'main.c', content: P1_REFERENCE }],
        },
      })
      expect(passRes.json().validationPassed).toBe(true)

      const cheatRes = await ctx.app.inject({
        method: 'POST',
        url: `/api/v1/sessions/${sid}/submit`,
        headers: { 'x-ka-dev-token': config.authToken, 'x-ka-session-secret': secret },
        payload: {
          requestId: 'p1-cheat',
          problemSlug: 'your-first-system-call',
          entrypoint: 'main.c',
          files: [
            {
              path: 'main.c',
              content:
                '#include <stdio.h>\n#include <unistd.h>\nint main(void){printf("PID=%d\\n",getpid());return 0;}',
            },
          ],
        },
      })
      expect(cheatRes.json().validationPassed).toBe(false)
    })
  }, 60000)

  it('validates Problem 2 reference pass and output-only imitation failure', async () => {
    await withSession('create-a-child-process', async (sid, secret) => {
      const passRes = await ctx.app.inject({
        method: 'POST',
        url: `/api/v1/sessions/${sid}/submit`,
        headers: { 'x-ka-dev-token': config.authToken, 'x-ka-session-secret': secret },
        payload: {
          requestId: 'p2-pass',
          problemSlug: 'create-a-child-process',
          entrypoint: 'main.c',
          files: [{ path: 'main.c', content: P2_REFERENCE }],
        },
      })
      expect(passRes.json().validationPassed).toBe(true)

      const fakeRes = await ctx.app.inject({
        method: 'POST',
        url: `/api/v1/sessions/${sid}/submit`,
        headers: { 'x-ka-dev-token': config.authToken, 'x-ka-session-secret': secret },
        payload: {
          requestId: 'p2-fake',
          problemSlug: 'create-a-child-process',
          entrypoint: 'main.c',
          files: [
            {
              path: 'main.c',
              content:
                '#include <stdio.h>\nint main(void){printf("child: pid=999 ppid=1\\nparent: reaped child=999 exit=42\\n");return 0;}',
            },
          ],
        },
      })
      expect(fakeRes.json().validationPassed).toBe(false)
    })
  }, 60000)

  it('validates Problem 3 broken starter failure, output-only imitation failure, and reference pass', async () => {
    await withSession('the-zombie-process', async (sid, secret) => {
      const brokenRes = await ctx.app.inject({
        method: 'POST',
        url: `/api/v1/sessions/${sid}/submit`,
        headers: { 'x-ka-dev-token': config.authToken, 'x-ka-session-secret': secret },
        payload: {
          requestId: 'p3-broken',
          problemSlug: 'the-zombie-process',
          entrypoint: 'zombie.c',
          files: [{ path: 'zombie.c', content: P3_BROKEN_STARTER }],
        },
      })
      expect(brokenRes.json().validationPassed).toBe(false)

      const fakeRes = await ctx.app.inject({
        method: 'POST',
        url: `/api/v1/sessions/${sid}/submit`,
        headers: { 'x-ka-dev-token': config.authToken, 'x-ka-session-secret': secret },
        payload: {
          requestId: 'p3-fake',
          problemSlug: 'the-zombie-process',
          entrypoint: 'zombie.c',
          files: [
            {
              path: 'zombie.c',
              content:
                '#include <stdio.h>\nint main(void){printf("child (pid=10): exiting\\nparent (pid=9): reaped child pid=10 (exit=0)\\n");return 0;}',
            },
          ],
        },
      })
      expect(fakeRes.json().validationPassed).toBe(false)

      const passRes = await ctx.app.inject({
        method: 'POST',
        url: `/api/v1/sessions/${sid}/submit`,
        headers: { 'x-ka-dev-token': config.authToken, 'x-ka-session-secret': secret },
        payload: {
          requestId: 'p3-pass',
          problemSlug: 'the-zombie-process',
          entrypoint: 'zombie.c',
          files: [{ path: 'zombie.c', content: P3_REFERENCE }],
        },
      })
      expect(passRes.json().validationPassed).toBe(true)
    })
  }, 60000)

  it('handles compile errors, runtime errors, timeouts, OOM, PID limits, output floods, and input limits', async () => {
    await withSession('your-first-system-call', async (sid, secret) => {
      const postRun = (requestId: string, files: Array<{ path: string; content: string }>) =>
        ctx.app.inject({
          method: 'POST',
          url: `/api/v1/sessions/${sid}/run`,
          headers: { 'x-ka-dev-token': config.authToken, 'x-ka-session-secret': secret },
          payload: { requestId, problemSlug: 'your-first-system-call', entrypoint: 'main.c', files },
        })

      expect((await postRun('ce', [{ path: 'main.c', content: 'broken syntax' }])).json().status).toBe(
        'compile_error',
      )
      expect(
        (await postRun('re', [{ path: 'main.c', content: 'int main(void){return 7;}' }])).json()
          .status,
      ).toBe('runtime_error')
      expect(
        (await postRun('tle', [{ path: 'main.c', content: 'int main(void){for(;;){} return 0;}' }]))
          .json().status,
      ).toBe('time_limit_exceeded')
      // Playground automatically recreates after TLE invalidation
      expect(
        (await postRun('after-tle', [{ path: 'main.c', content: P1_REFERENCE }])).json().status,
      ).toBe('completed')

      // Memory exhaustion (allocate 512MB in 256MB container)
      const oomRes = await postRun('oom', [
        {
          path: 'main.c',
          content:
            '#include <stdlib.h>\n#include <string.h>\nint main(void){size_t n=512ULL*1024*1024; char *p=malloc(n); if(p) memset(p,1,n); return 0;}',
        },
      ])
      expect(['memory_limit_exceeded', 'runtime_error']).toContain(oomRes.json().status)

      // PID quota exhaustion (fork bomb)
      const pidBombRes = await postRun('forkbomb', [
        {
          path: 'main.c',
          content: '#include <unistd.h>\nint main(void){for(int i=0;i<100;i++) fork(); sleep(2); return 0;}',
        },
      ])
      expect(['time_limit_exceeded', 'completed', 'runtime_error']).toContain(
        pidBombRes.json().status,
      )

      // Output flood
      const floodRes = await postRun('flood', [
        {
          path: 'main.c',
          content:
            '#include <stdio.h>\nint main(void){while(1){puts("AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA");} return 0;}',
        },
      ])
      expect(floodRes.json().status).toBe('output_limit_exceeded')

      // Duplicate file paths & >64KB file rejected
      expect(
        (
          await postRun('dup', [
            { path: 'main.c', content: 'int main(void){return 0;}' },
            { path: 'main.c', content: 'int main(void){return 0;}' },
          ])
        ).statusCode,
      ).toBe(400)

      expect(
        (await postRun('big', [{ path: 'main.c', content: 'a'.repeat(65 * 1024) }])).statusCode,
      ).toBe(400)
    })
  }, 120000)
})
