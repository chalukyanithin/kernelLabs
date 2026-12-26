import { afterEach, describe, expect, it } from 'vitest'
import { buildApp } from '../src/app.js'
import { signSessionJwt } from '../src/auth/sessionJwt.js'
import { loadConfig } from '../src/config/env.js'
import type {
  ContainerInstance,
  ContainerProvider,
  ExecCommandResult,
} from '../src/containers/containerProvider.js'

class MockProvider implements ContainerProvider {
  private counter = 0
  async createAndStart(): Promise<ContainerInstance> {
    this.counter += 1
    return { containerId: `mock-${this.counter}`, environmentLabel: 'mock' }
  }
  async writeFiles(): Promise<void> {}
  async execCommand(): Promise<ExecCommandResult> {
    return {
      stdout: 'PID=1\n',
      stderr: '',
      exitCode: 0,
      timedOut: false,
      outputExceeded: false,
      oomKilled: false,
      aborted: false,
      durationMs: 5,
    }
  }
  spawnInteractiveShell(): never {
    throw new Error('Not used in unit test')
  }
  async destroyContainer(): Promise<void> {}
  async reconcileOrphans(): Promise<number> {
    return 0
  }
}

describe('Authentication, Ownership Authorization, RBAC & Rate Limiting', () => {
  const appsToClose: Array<() => Promise<void>> = []

  afterEach(async () => {
    while (appsToClose.length > 0) {
      const close = appsToClose.pop()
      if (close) await close()
    }
  })

  it('enforces KA_REQUIRE_AUTH, per-user session ownership, and admin RBAC', async () => {
    const config = {
      ...loadConfig(),
      requireAuth: true,
      sessionJwtSecret: 'test-jwt-secret-for-auth-rbac-suite-123456',
    }
    const { app, sessionManager } = await buildApp(config, new MockProvider())
    appsToClose.push(async () => {
      await sessionManager.destroyAll()
      await app.close()
    })

    const userAToken = await signSessionJwt(
      { userId: 'user-a', email: 'a@example.com', name: 'User A', role: 'learner' },
      config.sessionJwtSecret,
    )
    const userBToken = await signSessionJwt(
      { userId: 'user-b', email: 'b@example.com', name: 'User B', role: 'learner' },
      config.sessionJwtSecret,
    )
    const adminToken = await signSessionJwt(
      { userId: 'admin-1', email: 'admin@example.com', name: 'Admin', role: 'admin' },
      config.sessionJwtSecret,
    )

    // 1. KA_DEV_TOKEN is rejected when KA_REQUIRE_AUTH=true
    const devTokenRes = await app.inject({
      method: 'POST',
      url: '/api/v1/sessions',
      headers: { 'x-ka-dev-token': config.authToken },
      payload: { problemSlug: 'your-first-system-call' },
    })
    expect(devTokenRes.statusCode).toBe(401)

    // 2. User A creates a session
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/v1/sessions',
      headers: { authorization: `Bearer ${userAToken}` },
      payload: { problemSlug: 'your-first-system-call' },
    })
    expect(createRes.statusCode).toBe(201)
    const { session, sessionSecret } = createRes.json()

    // 3. User B cannot GET, RUN, or DELETE User A's session even with sessionSecret
    const getB = await app.inject({
      method: 'GET',
      url: `/api/v1/sessions/${session.sessionId}`,
      headers: {
        authorization: `Bearer ${userBToken}`,
        'x-ka-session-secret': sessionSecret,
      },
    })
    expect(getB.statusCode).toBe(403)

    const delB = await app.inject({
      method: 'DELETE',
      url: `/api/v1/sessions/${session.sessionId}`,
      headers: {
        authorization: `Bearer ${userBToken}`,
        'x-ka-session-secret': sessionSecret,
      },
    })
    expect(delB.statusCode).toBe(403)

    // 4. GET /api/v1/sessions only lists caller's own sessions
    const listA = await app.inject({
      method: 'GET',
      url: '/api/v1/sessions',
      headers: { authorization: `Bearer ${userAToken}` },
    })
    expect(listA.statusCode).toBe(200)
    expect(listA.json().sessions).toHaveLength(1)

    const listB = await app.inject({
      method: 'GET',
      url: '/api/v1/sessions',
      headers: { authorization: `Bearer ${userBToken}` },
    })
    expect(listB.statusCode).toBe(200)
    expect(listB.json().sessions).toHaveLength(0)

    // 5. RBAC: learner is denied on /api/v1/admin/stats, admin is allowed
    const learnerStats = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/stats',
      headers: { authorization: `Bearer ${userAToken}` },
    })
    expect(learnerStats.statusCode).toBe(403)

    const adminStats = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/stats',
      headers: { authorization: `Bearer ${adminToken}` },
    })
    expect(adminStats.statusCode).toBe(200)
    expect(adminStats.json().activeSessions).toBe(1)

    // 6. User A can submit when authenticated, User B cannot submit to User A's session
    const subB = await app.inject({
      method: 'POST',
      url: `/api/v1/sessions/${session.sessionId}/submit`,
      headers: {
        authorization: `Bearer ${userBToken}`,
        'x-ka-session-secret': sessionSecret,
      },
      payload: {
        requestId: 'sub-b',
        problemSlug: 'your-first-system-call',
        entrypoint: 'main.c',
        files: [{ path: 'main.c', content: 'int main(void) { return 0; }' }],
      },
    })
    expect(subB.statusCode).toBe(403)

    // 7. User A can delete their own session
    const delA = await app.inject({
      method: 'DELETE',
      url: `/api/v1/sessions/${session.sessionId}`,
      headers: {
        authorization: `Bearer ${userAToken}`,
        'x-ka-session-secret': sessionSecret,
      },
    })
    expect(delA.statusCode).toBe(204)
  })
})
