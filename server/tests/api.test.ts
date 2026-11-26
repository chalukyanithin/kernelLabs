import type { ChildProcessWithoutNullStreams } from 'node:child_process'
import { describe, expect, it } from 'vitest'
import { buildApp } from '../src/app.js'
import { loadConfig } from '../src/config/env.js'
import type {
  ContainerProvider,
  ExecCommandResult,
  InteractiveShellHandle,
} from '../src/containers/containerProvider.js'

function createStubProvider(execImpl: (argv: string[]) => ExecCommandResult): ContainerProvider & {
  createdRoles: string[]
  destroyed: string[]
} {
  const createdRoles: string[] = []
  const destroyed: string[] = []
  let idx = 0

  return {
    createdRoles,
    destroyed,
    async createAndStart(sessionId, _limits, role) {
      idx++
      createdRoles.push(role)
      return {
        containerId: `cid-${role}-${idx}-${sessionId.slice(0, 6)}`,
        environmentLabel: 'Stub Linux',
      }
    },
    async writeFiles() { },
    async execCommand(_cid, argv) {
      return execImpl(argv)
    },
    spawnInteractiveShell(): InteractiveShellHandle {
      return {
        process: {} as ChildProcessWithoutNullStreams,
        resize: async () => { },
        terminate: async () => { },
      }
    },
    async destroyContainer(containerId) {
      destroyed.push(containerId)
    },
    async reconcileOrphans() {
      return 0
    },
  }
}

describe('Execution API Routes', () => {
  it('enforces auth, strict DELETE authorization, path security, and separate grading containers', async () => {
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
          aborted: false,
          durationMs: 40,
        }
      }
      if (argv[0] === 'test') {
        // Simulate missing libka_audit.so -> validation_unavailable
        return {
          stdout: '',
          stderr: '',
          exitCode: 1,
          timedOut: false,
          outputExceeded: false,
          oomKilled: false,
          aborted: false,
          durationMs: 2,
        }
      }
      return {
        stdout: 'PID=123\n',
        stderr: '',
        exitCode: 0,
        timedOut: false,
        outputExceeded: false,
        oomKilled: false,
        aborted: false,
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

    // 3. Create valid playground session
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/sessions',
      headers: { 'x-ka-dev-token': config.authToken },
      payload: { problemSlug: 'your-first-system-call' },
    })
    expect(created.statusCode).toBe(201)
    const { session, sessionSecret } = created.json()
    expect(provider.createdRoles).toEqual(['playground'])

    // 4. DELETE without secret or wrong secret must fail (403)
    const delMissing = await app.inject({
      method: 'DELETE',
      url: `/api/v1/sessions/${session.sessionId}`,
      headers: { 'x-ka-dev-token': config.authToken },
    })
    expect(delMissing.statusCode).toBe(403)

    const delWrong = await app.inject({
      method: 'DELETE',
      url: `/api/v1/sessions/${session.sessionId}`,
      headers: { 'x-ka-dev-token': config.authToken, 'x-ka-session-secret': 'wrong' },
    })
    expect(delWrong.statusCode).toBe(403)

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

    // 6. Submit provisions a disposable grading container and destroys it in finally
    const submitRes = await app.inject({
      method: 'POST',
      url: `/api/v1/sessions/${session.sessionId}/submit`,
      headers: { 'x-ka-dev-token': config.authToken, 'x-ka-session-secret': sessionSecret },
      payload: {
        requestId: 'req-sub-1',
        problemSlug: 'your-first-system-call',
        entrypoint: 'main.c',
        files: [{ path: 'main.c', content: 'int main(void){return 0;}' }],
      },
    })
    expect(submitRes.statusCode).toBe(200)
    expect(submitRes.json().status).toBe('validation_unavailable')
    expect(submitRes.json().validationPassed).toBe(false)
    expect(provider.createdRoles).toEqual(['playground', 'grading'])
    expect(provider.destroyed.some((id) => id.includes('grading'))).toBe(true)

    // 7. Authorized DELETE succeeds (204)
    const delOk = await app.inject({
      method: 'DELETE',
      url: `/api/v1/sessions/${session.sessionId}`,
      headers: { 'x-ka-dev-token': config.authToken, 'x-ka-session-secret': sessionSecret },
    })
    expect(delOk.statusCode).toBe(204)

    await app.close()
  })
})
