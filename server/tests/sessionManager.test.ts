import type { ChildProcessWithoutNullStreams } from 'node:child_process'
import { describe, expect, it, vi } from 'vitest'
import { loadConfig } from '../src/config/env.js'
import type { ContainerProvider } from '../src/containers/containerProvider.js'
import { SessionError, SessionManager } from '../src/sessions/sessionManager.js'

function createMockProvider(): ContainerProvider & { destroyed: string[]; orphansRemoved: number } {
  let counter = 0
  const destroyed: string[] = []
  return {
    destroyed,
    orphansRemoved: 2,
    async createAndStart(sessionId) {
      counter++
      return {
        containerId: `mock-container-${counter}-${sessionId.slice(0, 6)}`,
        environmentLabel: 'Mock Linux Container',
      }
    },
    async writeFiles() {},
    async execCommand() {
      return {
        stdout: '',
        stderr: '',
        exitCode: 0,
        timedOut: false,
        outputExceeded: false,
        oomKilled: false,
        durationMs: 5,
      }
    },
    spawnInteractiveShell() {
      return {} as ChildProcessWithoutNullStreams
    },
    async destroyContainer(containerId) {
      destroyed.push(containerId)
    },
    async reconcileOrphans() {
      return 2
    },
  }
}

describe('SessionManager', () => {
  it('creates, authorizes, and idempotently destroys sessions', async () => {
    const provider = createMockProvider()
    const manager = new SessionManager(loadConfig(), provider)

    const { session, sessionSecret } = await manager.createSession('the-zombie-process')
    expect(session.state).toBe('ready')

    expect(() => manager.getAuthorizedSession(session.sessionId, 'wrong-secret')).toThrow(
      SessionError,
    )
    expect(manager.getAuthorizedSession(session.sessionId, sessionSecret).sessionId).toBe(
      session.sessionId,
    )

    await manager.destroySession(session.sessionId, sessionSecret)
    await manager.destroySession(session.sessionId) // idempotent
    expect(provider.destroyed).toHaveLength(1)
  })

  it('enforces maximum active session limit', async () => {
    const provider = createMockProvider()
    const config = { ...loadConfig(), maxActiveSessions: 2 }
    const manager = new SessionManager(config, provider)

    await manager.createSession('your-first-system-call')
    await manager.createSession('create-a-child-process')
    await expect(manager.createSession('the-zombie-process')).rejects.toThrow(/Maximum active/)
  })

  it('expires idle sessions and cleans up containers', async () => {
    const provider = createMockProvider()
    const config = { ...loadConfig(), sessionIdleTimeoutMs: 10 }
    const manager = new SessionManager(config, provider)

    const { session, sessionSecret } = await manager.createSession('your-first-system-call')
    await new Promise((r) => setTimeout(r, 25))

    const cleaned = await manager.sweepExpiredSessions()
    expect(cleaned).toBe(1)
    expect(provider.destroyed).toHaveLength(1)
    expect(() => manager.getAuthorizedSession(session.sessionId, sessionSecret)).toThrow(
      /not found|expired/i,
    )
  })

  it('reconciles orphaned containers on startup', async () => {
    const provider = createMockProvider()
    const spy = vi.spyOn(provider, 'reconcileOrphans')
    const manager = new SessionManager(loadConfig(), provider)

    const removed = await manager.reconcileOrphans()
    expect(removed).toBe(2)
    expect(spy).toHaveBeenCalledTimes(1)
  })
})
