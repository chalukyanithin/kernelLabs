import { timingSafeEqual } from 'node:crypto'
import type { ServerConfig } from '../config/env.js'
import type { ContainerProvider } from '../containers/containerProvider.js'
import type { SessionLifecycleState, SessionLimits, SessionPublicInfo } from '../types/contracts.js'
import { generateSecureId } from '../utils/ids.js'

export interface ManagedSession {
  sessionId: string
  sessionSecret: string
  problemSlug: string
  state: SessionLifecycleState
  containerId: string | null
  environmentLabel: string
  createdAtMs: number
  lastActivityMs: number
  expiresAtMs: number
  limits: SessionLimits
  inFlight: boolean
}

export class SessionError extends Error {
  readonly statusCode: number
  readonly code: string

  constructor(statusCode: number, code: string, message: string) {
    super(message)
    this.statusCode = statusCode
    this.code = code
  }
}

export class SessionManager {
  private readonly sessions = new Map<string, ManagedSession>()
  private readonly config: ServerConfig
  private readonly provider: ContainerProvider
  private sweepTimer: NodeJS.Timeout | null = null

  constructor(config: ServerConfig, provider: ContainerProvider) {
    this.config = config
    this.provider = provider
  }

  startSweeper(intervalMs = 30_000): void {
    if (this.sweepTimer) return
    this.sweepTimer = setInterval(() => {
      void this.sweepExpiredSessions()
    }, intervalMs)
    this.sweepTimer.unref()
  }

  stopSweeper(): void {
    if (this.sweepTimer) {
      clearInterval(this.sweepTimer)
      this.sweepTimer = null
    }
  }

  async reconcileOrphans(): Promise<number> {
    const activeIds = new Set(this.sessions.keys())
    return this.provider.reconcileOrphans(activeIds)
  }

  async createSession(problemSlug: string): Promise<{
    session: SessionPublicInfo
    sessionSecret: string
  }> {
    await this.sweepExpiredSessions()

    const activeCount = Array.from(this.sessions.values()).filter(
      (s) => s.state === 'connecting' || s.state === 'ready' || s.state === 'running',
    ).length

    if (activeCount >= this.config.maxActiveSessions) {
      throw new SessionError(
        429,
        'MAX_SESSIONS_REACHED',
        `Maximum active sessions (${this.config.maxActiveSessions}) reached. Close another workspace tab or wait for idle expiration.`,
      )
    }

    const sessionId = generateSecureId(24)
    const sessionSecret = generateSecureId(24)
    const now = Date.now()
    const limits: SessionLimits = {
      memoryMb: this.config.sessionMemoryMb,
      cpuCount: this.config.sessionCpuCount,
      pidsLimit: this.config.sessionPidsLimit,
      executionTimeoutMs: this.config.executionTimeoutMs,
    }

    const record: ManagedSession = {
      sessionId,
      sessionSecret,
      problemSlug,
      state: 'connecting',
      containerId: null,
      environmentLabel: 'Provisioning...',
      createdAtMs: now,
      lastActivityMs: now,
      expiresAtMs: now + this.config.sessionMaxLifetimeMs,
      limits,
      inFlight: false,
    }

    this.sessions.set(sessionId, record)

    try {
      const instance = await this.provider.createAndStart(sessionId, limits)
      // If destroyed while provisioning, clean up immediately
      if (record.state === 'terminated' || record.state === 'expired') {
        await this.provider.destroyContainer(instance.containerId)
        throw new SessionError(410, 'SESSION_TERMINATED', 'Session was terminated during creation.')
      }
      record.containerId = instance.containerId
      record.environmentLabel = instance.environmentLabel
      record.state = 'ready'
      record.lastActivityMs = Date.now()

      return {
        session: this.toPublicInfo(record),
        sessionSecret,
      }
    } catch (err) {
      record.state = 'failed'
      this.sessions.delete(sessionId)
      if (err instanceof SessionError) throw err
      throw new SessionError(
        503,
        'SANDBOX_PROVISION_FAILED',
        'Failed to provision Linux execution container. Ensure Docker Engine is running and the sandbox image is built.',
      )
    }
  }

  getAuthorizedSession(sessionId: string, providedSecret: string | undefined): ManagedSession {
    const record = this.sessions.get(sessionId)
    if (!record) {
      throw new SessionError(404, 'SESSION_NOT_FOUND', 'Execution session not found.')
    }

    if (!providedSecret || !this.constantTimeEquals(record.sessionSecret, providedSecret)) {
      throw new SessionError(403, 'SESSION_FORBIDDEN', 'Invalid session credentials.')
    }

    this.checkExpiration(record)
    return record
  }

  getSessionPublic(sessionId: string, providedSecret: string | undefined): SessionPublicInfo {
    const record = this.getAuthorizedSession(sessionId, providedSecret)
    return this.toPublicInfo(record)
  }

  touchActivity(record: ManagedSession): void {
    record.lastActivityMs = Date.now()
  }

  async destroySession(sessionId: string, providedSecret?: string): Promise<void> {
    const record = this.sessions.get(sessionId)
    if (!record) return

    if (providedSecret !== undefined && !this.constantTimeEquals(record.sessionSecret, providedSecret)) {
      throw new SessionError(403, 'SESSION_FORBIDDEN', 'Invalid session credentials.')
    }

    if (record.state === 'terminated') return

    record.state = 'terminated'
    const cid = record.containerId
    record.containerId = null
    this.sessions.delete(sessionId)

    if (cid) {
      await this.provider.destroyContainer(cid)
    }
  }

  async sweepExpiredSessions(): Promise<number> {
    const now = Date.now()
    let cleaned = 0

    for (const [id, record] of this.sessions.entries()) {
      const idleExpired = now - record.lastActivityMs > this.config.sessionIdleTimeoutMs
      const lifetimeExpired = now > record.expiresAtMs

      if (idleExpired || lifetimeExpired) {
        record.state = 'expired'
        const cid = record.containerId
        record.containerId = null
        this.sessions.delete(id)
        if (cid) {
          await this.provider.destroyContainer(cid)
        }
        cleaned++
      }
    }

    return cleaned
  }

  async destroyAll(): Promise<void> {
    const ids = Array.from(this.sessions.keys())
    await Promise.all(ids.map((id) => this.destroySession(id)))
  }

  toPublicInfo(record: ManagedSession): SessionPublicInfo {
    return {
      sessionId: record.sessionId,
      problemSlug: record.problemSlug,
      state: record.state,
      environmentLabel: record.environmentLabel,
      createdAt: new Date(record.createdAtMs).toISOString(),
      expiresAt: new Date(record.expiresAtMs).toISOString(),
      limits: record.limits,
    }
  }

  private checkExpiration(record: ManagedSession): void {
    const now = Date.now()
    if (
      record.state === 'expired' ||
      now - record.lastActivityMs > this.config.sessionIdleTimeoutMs ||
      now > record.expiresAtMs
    ) {
      record.state = 'expired'
      const cid = record.containerId
      record.containerId = null
      this.sessions.delete(record.sessionId)
      if (cid) {
        void this.provider.destroyContainer(cid)
      }
      throw new SessionError(410, 'SESSION_EXPIRED', 'Execution session expired due to timeout.')
    }
    if (record.state === 'terminated') {
      throw new SessionError(410, 'SESSION_TERMINATED', 'Execution session has been terminated.')
    }
  }

  private constantTimeEquals(a: string, b: string): boolean {
    const bufA = Buffer.from(a, 'utf8')
    const bufB = Buffer.from(b, 'utf8')
    if (bufA.length !== bufB.length) return false
    return timingSafeEqual(bufA, bufB)
  }
}
