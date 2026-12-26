import { timingSafeEqual } from 'node:crypto'
import type { ServerConfig } from '../config/env.js'
import type { ContainerProvider } from '../containers/containerProvider.js'
import type { SessionLifecycleState, SessionLimits, SessionPublicInfo } from '../types/contracts.js'
import { generateSecureId } from '../utils/ids.js'

export interface ActiveOperation {
  kind: 'run' | 'submit'
  requestId: string
  abortController: AbortController
}

export interface ManagedSession {
  sessionId: string
  sessionSecret: string
  ownerId: string | null
  problemSlug: string
  state: SessionLifecycleState
  containerId: string | null
  playgroundInvalidated: boolean
  environmentLabel: string
  createdAtMs: number
  lastActivityMs: number
  expiresAtMs: number
  limits: SessionLimits
  activeOperation: ActiveOperation | null
  activeTerminalSockets: number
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
  private readonly activeGradingContainers = new Set<string>()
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

  getTotalActiveContainerCount(): number {
    let playgrounds = 0
    for (const s of this.sessions.values()) {
      if (s.containerId || s.state === 'connecting') {
        playgrounds++
      }
    }
    return playgrounds + this.activeGradingContainers.size
  }

  registerGradingContainer(containerId: string): void {
    this.activeGradingContainers.add(containerId)
  }

  unregisterGradingContainer(containerId: string): void {
    this.activeGradingContainers.delete(containerId)
  }

  assertGlobalContainerCapacity(): void {
    if (this.getTotalActiveContainerCount() >= this.config.maxTotalContainers) {
      throw new SessionError(
        429,
        'MAX_CONTAINERS_REACHED',
        `Global sandbox capacity (${this.config.maxTotalContainers} containers) reached. Try again shortly.`,
      )
    }
  }

  async reconcileOrphans(): Promise<number> {
    const activeIds = new Set(this.sessions.keys())
    return this.provider.reconcileOrphans(activeIds)
  }

  async createSession(
    problemSlug: string,
    ownerId: string | null = null,
  ): Promise<{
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

    this.assertGlobalContainerCapacity()

    const sessionId = generateSecureId(24)
    const sessionSecret = generateSecureId(24)
    const now = Date.now()
    const limits: SessionLimits = {
      memoryMb: this.config.sessionMemoryMb,
      cpuCount: this.config.sessionCpuCount,
      pidsLimit: this.config.sessionPidsLimit,
      executionTimeoutMs: this.config.executionTimeoutMs,
      submissionTotalTimeoutMs: this.config.submissionTotalTimeoutMs,
    }

    const record: ManagedSession = {
      sessionId,
      sessionSecret,
      ownerId,
      problemSlug,
      state: 'connecting',
      containerId: null,
      playgroundInvalidated: false,
      environmentLabel: 'Provisioning...',
      createdAtMs: now,
      lastActivityMs: now,
      expiresAtMs: now + this.config.sessionMaxLifetimeMs,
      limits,
      activeOperation: null,
      activeTerminalSockets: 0,
    }

    this.sessions.set(sessionId, record)

    try {
      const instance = await this.provider.createAndStart(sessionId, limits, 'playground')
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

  getAuthorizedSession(
    sessionId: string,
    providedSecret: string | undefined,
    requesterOwnerId: string | null = null,
  ): ManagedSession {
    const record = this.sessions.get(sessionId)
    if (!record) {
      throw new SessionError(404, 'SESSION_NOT_FOUND', 'Execution session not found.')
    }

    if (record.ownerId !== null && record.ownerId !== requesterOwnerId) {
      throw new SessionError(403, 'SESSION_FORBIDDEN', 'You do not own this execution session.')
    }

    if (!providedSecret || !this.constantTimeEquals(record.sessionSecret, providedSecret)) {
      throw new SessionError(403, 'SESSION_FORBIDDEN', 'Invalid session credentials.')
    }

    this.checkExpiration(record)
    return record
  }

  getSessionPublic(
    sessionId: string,
    providedSecret: string | undefined,
    requesterOwnerId: string | null = null,
  ): SessionPublicInfo {
    const record = this.getAuthorizedSession(sessionId, providedSecret, requesterOwnerId)
    return this.toPublicInfo(record)
  }

  listSessionsForOwner(ownerId: string | null): SessionPublicInfo[] {
    return Array.from(this.sessions.values())
      .filter((s) => s.ownerId === ownerId)
      .map((s) => this.toPublicInfo(s))
  }

  getMetrics() {
    return {
      activeSessions: this.sessions.size,
      activeContainers: this.getTotalActiveContainerCount(),
      maxActiveSessions: this.config.maxActiveSessions,
      maxTotalContainers: this.config.maxTotalContainers,
    }
  }

  touchActivity(record: ManagedSession): void {
    record.lastActivityMs = Date.now()
  }

  acquireOperationLock(
    record: ManagedSession,
    kind: 'run' | 'submit',
    requestId: string,
  ): AbortController {
    if (record.state === 'terminated' || record.state === 'expired') {
      throw new SessionError(410, 'SESSION_EXPIRED', `Session is ${record.state}.`)
    }
    if (record.activeOperation !== null) {
      throw new SessionError(
        409,
        'EXECUTION_IN_PROGRESS',
        `A ${record.activeOperation.kind} operation is already in progress for this session.`,
      )
    }
    if (record.state !== 'ready') {
      throw new SessionError(409, 'SESSION_NOT_READY', `Session is in state '${record.state}'.`)
    }

    const abortController = new AbortController()
    record.activeOperation = { kind, requestId, abortController }
    record.state = 'running'
    return abortController
  }

  releaseOperationLock(record: ManagedSession, requestId: string): void {
    if (record.activeOperation?.requestId === requestId) {
      record.activeOperation = null
    }
    if (record.state === 'running') {
      record.state = 'ready'
    }
    record.lastActivityMs = Date.now()
  }

  async ensurePlaygroundContainer(record: ManagedSession): Promise<string> {
    if (record.containerId && !record.playgroundInvalidated) {
      return record.containerId
    }

    if (record.containerId) {
      const oldCid = record.containerId
      record.containerId = null
      await this.provider.destroyContainer(oldCid)
    }

    this.assertGlobalContainerCapacity()
    const instance = await this.provider.createAndStart(record.sessionId, record.limits, 'playground')
    if (record.state === 'terminated' || record.state === 'expired') {
      await this.provider.destroyContainer(instance.containerId)
      throw new SessionError(410, 'SESSION_TERMINATED', 'Session was terminated during recreation.')
    }
    record.containerId = instance.containerId
    record.playgroundInvalidated = false
    record.environmentLabel = instance.environmentLabel
    return instance.containerId
  }

  /**
   * Public authorized session deletion: ALWAYS requires valid session credentials.
   */
  async deleteAuthorizedSession(
    sessionId: string,
    providedSecret: string | undefined,
    requesterOwnerId: string | null = null,
  ): Promise<void> {
    const record = this.sessions.get(sessionId)
    if (!record) {
      if (!providedSecret) {
        throw new SessionError(403, 'SESSION_FORBIDDEN', 'Missing session credentials.')
      }
      return
    }

    if (record.ownerId !== null && record.ownerId !== requesterOwnerId) {
      throw new SessionError(403, 'SESSION_FORBIDDEN', 'You do not own this execution session.')
    }

    if (!providedSecret || !this.constantTimeEquals(record.sessionSecret, providedSecret)) {
      throw new SessionError(403, 'SESSION_FORBIDDEN', 'Invalid session credentials.')
    }

    await this.internalDestroySession(sessionId, 'terminated')
  }

  /**
   * Internal administrative cleanup for expiration, shutdown, and sweeps.
   */
  private async internalDestroySession(
    sessionId: string,
    finalState: 'terminated' | 'expired',
  ): Promise<void> {
    const record = this.sessions.get(sessionId)
    if (!record) return
    if (record.state === 'terminated' || record.state === 'expired') return

    record.state = finalState
    if (record.activeOperation) {
      record.activeOperation.abortController.abort(new Error(`Session ${finalState}`))
      record.activeOperation = null
    }

    const cid = record.containerId
    record.containerId = null
    this.sessions.delete(sessionId)

    if (cid) {
      await this.provider.destroyContainer(cid)
    }
  }

  async sweepExpiredSessions(): Promise<number> {
    const now = Date.now()
    const toExpire: string[] = []

    for (const [id, record] of this.sessions.entries()) {
      const idleExpired = now - record.lastActivityMs > this.config.sessionIdleTimeoutMs
      const lifetimeExpired = now > record.expiresAtMs
      if (idleExpired || lifetimeExpired) {
        toExpire.push(id)
      }
    }

    await Promise.all(toExpire.map((id) => this.internalDestroySession(id, 'expired')))
    return toExpire.length
  }

  async destroyAll(): Promise<void> {
    const ids = Array.from(this.sessions.keys())
    await Promise.all(ids.map((id) => this.internalDestroySession(id, 'terminated')))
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
      void this.internalDestroySession(record.sessionId, 'expired')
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
