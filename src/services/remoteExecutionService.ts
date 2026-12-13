import type {
  ExecutionOutcome,
  ExecutionService,
  ExecutionSession,
  ExecutionSessionState,
  RunSourceRequest,
  TerminalOutputListener,
  TerminalStatusListener,
} from '../types/execution'

interface RemoteCreateSessionResponse {
  session: ExecutionSession
  sessionSecret: string
}

interface RemoteExecutionResponse {
  requestId: string
  sessionId: string
  status: ExecutionOutcome['status']
  message: string
  compilerStdout: string
  compilerStderr: string
  stdout: string
  stderr: string
  exitCode: number | null
  durationMs: number | null
  validationPassed?: boolean
  checkResults?: ExecutionOutcome['checkResults']
}

interface RemoteErrorBody {
  error?: {
    code?: string
    message?: string
  }
}

export class RemoteExecutionService implements ExecutionService {
  readonly isAvailable = true
  readonly providerName: string

  private readonly baseUrl: string
  private readonly devToken: string
  private readonly sessionSecrets = new Map<string, string>()
  private readonly sockets = new Map<string, WebSocket>()
  private readonly outputListeners = new Map<string, Set<TerminalOutputListener>>()
  private readonly statusListeners = new Map<string, Set<TerminalStatusListener>>()

  constructor(baseUrl: string, devToken: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, '')
    this.devToken = devToken
    this.providerName = `RemoteExecutionService (${this.baseUrl})`
  }

  async createSession(problemSlug: string): Promise<ExecutionSession> {
    const res = await this.fetchJson<RemoteCreateSessionResponse>('/api/v1/sessions', {
      method: 'POST',
      body: JSON.stringify({ problemSlug }),
    })
    this.sessionSecrets.set(res.session.sessionId, res.sessionSecret)
    return res.session
  }

  async getSessionStatus(sessionId: string): Promise<ExecutionSession> {
    const res = await this.fetchJson<{ session: ExecutionSession }>(
      `/api/v1/sessions/${encodeURIComponent(sessionId)}`,
      {
        method: 'GET',
        headers: this.sessionHeaders(sessionId),
      },
    )
    return res.session
  }

  async sendTerminalInput(sessionId: string, data: string): Promise<void> {
    const ws = this.sockets.get(sessionId)
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'input', data }))
    }
  }

  async resizeTerminal(sessionId: string, cols: number, rows: number): Promise<void> {
    const ws = this.sockets.get(sessionId)
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'resize', cols, rows }))
    }
  }

  onTerminalOutput(sessionId: string, listener: TerminalOutputListener): () => void {
    let set = this.outputListeners.get(sessionId)
    if (!set) {
      set = new Set()
      this.outputListeners.set(sessionId, set)
    }
    set.add(listener)

    this.ensureSocket(sessionId)

    return () => {
      const listeners = this.outputListeners.get(sessionId)
      if (listeners) {
        listeners.delete(listener)
        if (listeners.size === 0) {
          this.outputListeners.delete(sessionId)
          this.closeSocket(sessionId)
        }
      }
    }
  }

  onTerminalStatus(sessionId: string, listener: TerminalStatusListener): () => void {
    let set = this.statusListeners.get(sessionId)
    if (!set) {
      set = new Set()
      this.statusListeners.set(sessionId, set)
    }
    set.add(listener)
    return () => {
      this.statusListeners.get(sessionId)?.delete(listener)
    }
  }

  async runSourceFiles(request: RunSourceRequest): Promise<ExecutionOutcome> {
    const res = await this.fetchJson<RemoteExecutionResponse>(
      `/api/v1/sessions/${encodeURIComponent(request.sessionId)}/run`,
      {
        method: 'POST',
        headers: this.sessionHeaders(request.sessionId),
        body: JSON.stringify({
          requestId: request.requestId,
          problemSlug: request.problemSlug,
          entrypoint: request.entrypoint,
          files: request.files,
        }),
      },
    )
    return { available: true, ...res }
  }

  async submitSolution(request: RunSourceRequest): Promise<ExecutionOutcome> {
    const res = await this.fetchJson<RemoteExecutionResponse>(
      `/api/v1/sessions/${encodeURIComponent(request.sessionId)}/submit`,
      {
        method: 'POST',
        headers: this.sessionHeaders(request.sessionId),
        body: JSON.stringify({
          requestId: request.requestId,
          problemSlug: request.problemSlug,
          entrypoint: request.entrypoint,
          files: request.files,
        }),
      },
    )
    return { available: true, ...res }
  }

  async destroySession(sessionId: string): Promise<void> {
    this.closeSocket(sessionId)
    const secret = this.sessionSecrets.get(sessionId)
    this.sessionSecrets.delete(sessionId)
    if (!secret) return

    try {
      await fetch(`${this.baseUrl}/api/v1/sessions/${encodeURIComponent(sessionId)}`, {
        method: 'DELETE',
        headers: {
          'x-ka-dev-token': this.devToken,
          'x-ka-session-secret': secret,
        },
      })
    } catch {
      // Best-effort cleanup on unmount
    }
  }

  private ensureSocket(sessionId: string): void {
    const existing = this.sockets.get(sessionId)
    if (existing && (existing.readyState === WebSocket.OPEN || existing.readyState === WebSocket.CONNECTING)) {
      return
    }

    const secret = this.sessionSecrets.get(sessionId)
    if (!secret) {
      this.emitStatus(sessionId, 'disconnected', 'Session credentials not available.')
      return
    }

    const wsBase = this.baseUrl.replace(/^http/i, 'ws')
    const url = `${wsBase}/api/v1/sessions/${encodeURIComponent(sessionId)}/terminal?token=${encodeURIComponent(this.devToken)}&secret=${encodeURIComponent(secret)}`

    this.emitStatus(sessionId, 'connecting', 'Connecting to container PTY...')
    const ws = new WebSocket(url)
    this.sockets.set(sessionId, ws)

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(String(event.data)) as {
          type: 'output' | 'status'
          data?: string
          state?: ExecutionSessionState
          message?: string
        }
        if (msg.type === 'output' && typeof msg.data === 'string') {
          this.outputListeners.get(sessionId)?.forEach((fn) => fn(msg.data!))
        } else if (msg.type === 'status' && msg.state) {
          this.emitStatus(sessionId, msg.state, msg.message)
        }
      } catch {
        // Ignore malformed frame
      }
    }

    ws.onerror = () => {
      this.emitStatus(sessionId, 'failed', 'WebSocket terminal error.')
    }

    ws.onclose = () => {
      if (this.sockets.get(sessionId) === ws) {
        this.sockets.delete(sessionId)
        this.emitStatus(sessionId, 'disconnected', 'Terminal disconnected.')
      }
    }
  }

  private closeSocket(sessionId: string): void {
    const ws = this.sockets.get(sessionId)
    if (ws) {
      this.sockets.delete(sessionId)
      try {
        ws.close()
      } catch {
        // Ignore
      }
    }
  }

  private emitStatus(sessionId: string, state: ExecutionSessionState, detail?: string): void {
    this.statusListeners.get(sessionId)?.forEach((fn) => fn(state, detail))
  }

  private sessionHeaders(sessionId: string): Record<string, string> {
    const secret = this.sessionSecrets.get(sessionId)
    return secret ? { 'x-ka-session-secret': secret } : {}
  }

  private async fetchJson<T>(path: string, init: RequestInit): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'x-ka-dev-token': this.devToken,
        ...(init.headers as Record<string, string> | undefined),
      },
    })

    if (!res.ok) {
      let message = `Execution backend returned HTTP ${res.status}`
      try {
        const errBody = (await res.json()) as RemoteErrorBody
        if (errBody?.error?.message) {
          message = errBody.error.message
        }
      } catch {
        // Ignore non-JSON error body
      }
      throw new Error(message)
    }

    return (await res.json()) as T
  }
}
