import type { ChildProcessWithoutNullStreams } from 'node:child_process'
import { describe, expect, it } from 'vitest'
import { buildApp } from '../src/app.js'
import { loadConfig } from '../src/config/env.js'
import type { ContainerProvider, ExecCommandResult } from '../src/containers/containerProvider.js'

function createStubProvider(execImpl: (argv: string[]) => ExecCommandResult): ContainerProvider {
  return {
    async createAndStart(sessionId) {
      return { containerId: `cid-${sessionId.slice(0, 8)}`, environmentLabel: 'Stub Linux' }
    },
    async writeFiles() {},
    async execCommand(_cid, argv) {
      return execImpl(argv)
    },
    spawnInteractiveShell() {
      return {} as ChildProcessWithoutNullStreams
    },
    async destroyContainer() {},
    async reconcileOrphans() {
      return 0
    },
  }
}

describe('Execution API Routes', () => {
  it('enforces auth token, session ownership, path security, and preview-only rejection', async () => {
    const config = loadConfig()
    const provider = createStubProvider((argv) => {
      if (argv[0] === 'gcc') {
        return {
          stdout: '',
          stderr: '',
          exitCode: 0,
          timedOut: false,
          outputExceeded: false,
          oomKilled: false,
          durationMs: 40,
        }
      }
      return {
        stdout: 'PID=123\n',
        stderr: '',
        exitCode: 0,
        timedOut: false,
        outputExceeded: false,
        oomKilled: false,
        durationMs: 10,
      }
    })

    const { app } = await buildApp(config, provider)

    // 1. Unauthorized without token
    const unauth = await app.inject({
      method: 'POST',
      url: '/api/v1/sessions',
      payload: { problemSlug: 'your-first-system-call' },
    })
    expect(unauth.statusCode).toBe(401)

    // 2. Preview-only problem rejected
    const previewRes = await app.inject({
      method: 'POST',
      url: '/api/v1/sessions',
      headers: { 'x-ka-dev-token': config.authToken },
      payload: { problemSlug: 'your-first-kernel-module' },
    })
    expect(previewRes.statusCode).toBe(400)

    // 3. Create valid session
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/sessions',
      headers: { 'x-ka-dev-token': config.authToken },
      payload: { problemSlug: 'your-first-system-call' },
    })
    expect(created.statusCode).toBe(201)
    const { session, sessionSecret } = created.json()

    // 4. Unauthorized session access with wrong secret
    const forbidden = await app.inject({
      method: 'GET',
      url: `/api/v1/sessions/${session.sessionId}`,
      headers: { 'x-ka-dev-token': config.authToken, 'x-ka-session-secret': 'wrong' },
    })
    expect(forbidden.statusCode).toBe(403)

    // 5. Path traversal rejection
    const traversal = await app.inject({
      method: 'POST',
      url: `/api/v1/sessions/${session.sessionId}/run`,
      headers: { 'x-ka-dev-token': config.authToken, 'x-ka-session-secret': sessionSecret },
      payload: {
        requestId: 'req-trav',
        problemSlug: 'your-first-system-call',
        entrypoint: 'main.c',
        files: [{ path: '../../etc/passwd', content: 'x' }],
      },
    })
    expect(traversal.statusCode).toBe(400)

    // 6. Successful run
    const runOk = await app.inject({
      method: 'POST',
      url: `/api/v1/sessions/${session.sessionId}/run`,
      headers: { 'x-ka-dev-token': config.authToken, 'x-ka-session-secret': sessionSecret },
      payload: {
        requestId: 'req-ok',
        problemSlug: 'your-first-system-call',
        entrypoint: 'main.c',
        files: [{ path: 'main.c', content: 'int main(void){return 0;}' }],
      },
    })
    expect(runOk.statusCode).toBe(200)
    expect(runOk.json().status).toBe('completed')

    await app.close()
  })
})
