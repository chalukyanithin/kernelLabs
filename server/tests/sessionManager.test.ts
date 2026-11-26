import type { ChildProcessWithoutNullStreams } from 'node:child_process'
import { describe, expect, it, vi } from 'vitest'
import { loadConfig } from '../src/config/env.js'
import type { ContainerProvider, InteractiveShellHandle } from '../src/containers/containerProvider.js'
import { SessionError, SessionManager } from '../src/sessions/sessionManager.js'

function createMockProvider(): ContainerProvider & { destroyed: string[] } {
  let counter = 0
  const destroyed: string[] = []
  return {
    destroyed,
    async createAndStart(sessionId, _limits, role) {
      counter++
      return {
        containerId: `mock-${role}-${counter}-${sessionId.slice(0, 6)}`,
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
        aborted: false,
        durationMs: 5,
      }
    },
    spawnInteractiveShell(): InteractiveShellHandle {
      return {
        process: {} as ChildProcessWithoutNullStreams,
        resize: async () => {},
        terminate: async () => {},
      }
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
  it('enforces missing, invalid, and valid session secrets on public deletion', async () => {
    const provider = createMockProvider()
    const manager = new SessionManager(loadConfig(), provider)

    const { session, sessionSecret } = await manager.createSession('the-zombie-process')

    await expect(manager.deleteAuthorizedSession(session.sessionId, undefined)).rejects.toThrow(
      SessionError,
    )
    await expect(manager.deleteAuthorizedSession(session.sessionId, 'wrong-secret')).rejects.toThrow(
      SessionError,
    )
    expect(provider.destroyed).toHaveLength(0)

    await manager.deleteAuthorizedSession(session.sessionId, sessionSecret)
    expect(provider.destroyed).toHaveLength(1)

    // Idempotent once deleted if valid secret provided
    await manager.deleteAuthorizedSession(session.sessionId, sessionSecret)
    expect(provider.destroyed).toHaveLength(1)
  })

  it('prevents concurrent run/submit locks and aborts in-flight operation on deletion', async () => {
    const provider = createMockProvider()
    const manager = new SessionManager(loadConfig(), provider)

    const { session, sessionSecret } = await manager.createSession('the-zombie-process')
    const managed = manager.getAuthorizedSession(session.sessionId, sessionSecret)

    const ac = manager.acquireOperationLock(managed, 'submit', 'req-1')
    expect(ac.signal.aborted).toBe(false)

    // Simultaneous Run or Submit is rejected with 409
    expect(() => manager.acquireOperationLock(managed, 'run', 'req-2')).toThrow(
      /already in progress/i,
    )
    expect(() => manager.acquireOperationLock(managed, 'submit', 'req-3')).toThrow(
      /already in progress/i,
    )

    // Deleting session during active operation aborts it and prevents stale state reset
    await manager.deleteAuthorizedSession(session.sessionId, sessionSecret)
    expect(ac.signal.aborted).toBe(true)
    expect(managed.state).toBe('terminated')

    manager.releaseOperationLock(managed, 'req-1')
    expect(managed.state).toBe('terminated')
  })

  it('enforces maximum active session limit', async () => {
    const provider = createMockProvider()
    const config = { ...loadConfig(), maxActiveSessions: 2, maxTotalContainers: 4 }
    const manager = new SessionManager(config, provider)

    await manager.createSession('your-first-system-call')
    await manager.createSession('create-a-child-process')
    await expect(manager.createSession('the-zombie-process')).rejects.toThrow(/Maximum active/)
  })

  it('expires idle sessions via internal cleanup and cleans up containers', async () => {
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
