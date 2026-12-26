import { StringDecoder } from 'node:string_decoder'
import type { FastifyInstance } from 'fastify'
import type { ServerConfig } from '../config/env.js'
import type { ContainerProvider } from '../containers/containerProvider.js'
import { isValidDevToken, resolveRequestAuthUser } from '../middleware/authMiddleware.js'
import type { SessionManager } from '../sessions/sessionManager.js'
import { generateSecureId } from '../utils/ids.js'

interface TerminalQuery {
  token?: string
  secret?: string
}

interface ClientTerminalMessage {
  type: 'input' | 'resize'
  data?: string
  cols?: number
  rows?: number
}

const BACKPRESSURE_HIGH_WATERMARK = 64 * 1024

export async function registerTerminalGateway(
  app: FastifyInstance,
  deps: {
    config: ServerConfig
    provider: ContainerProvider
    sessionManager: SessionManager
  },
) {
  app.get<{ Params: { id: string }; Querystring: TerminalQuery }>(
    '/api/v1/sessions/:id/terminal',
    { websocket: true },
    async (socket, request) => {
      const origin = request.headers.origin
      if (origin && origin !== deps.config.corsOrigin) {
        socket.send(
          JSON.stringify({
            type: 'status',
            state: 'failed',
            message: 'WebSocket origin rejected.',
          }),
        )
        socket.close(1008, 'Origin rejected')
        return
      }

      const { token, secret } = request.query
      const authUser = await resolveRequestAuthUser(request, deps.config)
      const devTokenOk = !deps.config.requireAuth && isValidDevToken(token, deps.config.authToken)

      if (!authUser && !devTokenOk) {
        socket.send(
          JSON.stringify({
            type: 'status',
            state: 'failed',
            message: 'Unauthorized terminal connection.',
          }),
        )
        socket.close(1008, 'Unauthorized')
        return
      }

      let session
      try {
        session = deps.sessionManager.getAuthorizedSession(
          request.params.id,
          secret,
          authUser?.userId ?? null,
        )
      } catch (err: unknown) {
        socket.send(
          JSON.stringify({
            type: 'status',
            state: 'expired',
            message: err instanceof Error ? err.message : 'Invalid or expired session.',
          }),
        )
        socket.close(1008, 'Session invalid')
        return
      }

      if (session.activeTerminalSockets >= deps.config.wsMaxConnectionsPerSession) {
        socket.send(
          JSON.stringify({
            type: 'status',
            state: 'failed',
            message: `Maximum concurrent terminal connections (${deps.config.wsMaxConnectionsPerSession}) reached for this session.`,
          }),
        )
        socket.close(1008, 'Connection limit reached')
        return
      }

      if (!session.containerId) {
        socket.send(
          JSON.stringify({
            type: 'status',
            state: 'failed',
            message: 'Playground container is not provisioned yet.',
          }),
        )
        socket.close(1011, 'Container unavailable')
        return
      }

      session.activeTerminalSockets++
      const terminalId = generateSecureId(8)
      const shellHandle = deps.provider.spawnInteractiveShell(session.containerId, terminalId)
      const shell = shellHandle.process
      const stdoutDecoder = new StringDecoder('utf8')
      const stderrDecoder = new StringDecoder('utf8')

      let cleanedUp = false
      let backpressureTimer: NodeJS.Timeout | null = null

      const cleanup = () => {
        if (cleanedUp) return
        cleanedUp = true
        if (backpressureTimer) {
          clearInterval(backpressureTimer)
          backpressureTimer = null
        }
        session.activeTerminalSockets = Math.max(0, session.activeTerminalSockets - 1)
        void shellHandle.terminate()
      }

      socket.send(
        JSON.stringify({
          type: 'status',
          state: 'ready',
          message: `Connected to ${session.environmentLabel}`,
        }),
      )

      const forwardChunk = (decoder: StringDecoder, chunk: Buffer) => {
        if (socket.readyState !== 1) return
        const text = decoder.write(chunk)
        if (text.length > 0) {
          socket.send(JSON.stringify({ type: 'output', data: text }))
        }
        if (socket.bufferedAmount > BACKPRESSURE_HIGH_WATERMARK) {
          shell.stdout.pause()
          shell.stderr.pause()
          if (!backpressureTimer) {
            backpressureTimer = setInterval(() => {
              if (socket.readyState !== 1 || socket.bufferedAmount <= BACKPRESSURE_HIGH_WATERMARK / 2) {
                if (backpressureTimer) {
                  clearInterval(backpressureTimer)
                  backpressureTimer = null
                }
                if (socket.readyState === 1) {
                  shell.stdout.resume()
                  shell.stderr.resume()
                }
              }
            }, 50)
          }
        }
      }

      shell.stdout.on('data', (chunk: Buffer) => forwardChunk(stdoutDecoder, chunk))
      shell.stderr.on('data', (chunk: Buffer) => forwardChunk(stderrDecoder, chunk))

      shell.on('error', () => {
        if (socket.readyState === 1) {
          socket.send(
            JSON.stringify({
              type: 'status',
              state: 'failed',
              message: 'Interactive shell process error.',
            }),
          )
          socket.close(1011, 'Shell error')
        }
        cleanup()
      })

      shell.on('close', () => {
        if (socket.readyState === 1) {
          const tailOut = stdoutDecoder.end()
          const tailErr = stderrDecoder.end()
          if (tailOut) socket.send(JSON.stringify({ type: 'output', data: tailOut }))
          if (tailErr) socket.send(JSON.stringify({ type: 'output', data: tailErr }))
          socket.send(
            JSON.stringify({
              type: 'status',
              state: 'disconnected',
              message: 'Container shell exited.',
            }),
          )
          socket.close(1000, 'Shell exited')
        }
        cleanup()
      })

      socket.on('message', (raw: Buffer | string) => {
        const byteLen = typeof raw === 'string' ? Buffer.byteLength(raw, 'utf8') : raw.length
        if (byteLen > deps.config.wsMaxInputBytes) {
          socket.send(
            JSON.stringify({
              type: 'status',
              state: 'failed',
              message: `Terminal message exceeded ${deps.config.wsMaxInputBytes} byte limit.`,
            }),
          )
          socket.close(1009, 'Message too big')
          cleanup()
          return
        }

        try {
          deps.sessionManager.getAuthorizedSession(session.sessionId, secret)
          deps.sessionManager.touchActivity(session)
        } catch {
          socket.send(
            JSON.stringify({
              type: 'status',
              state: 'expired',
              message: 'Session expired.',
            }),
          )
          socket.close(1000, 'Session expired')
          cleanup()
          return
        }

        const text = typeof raw === 'string' ? raw : raw.toString('utf8')
        try {
          const msg = JSON.parse(text) as ClientTerminalMessage
          if (msg.type === 'input' && typeof msg.data === 'string') {
            if (shell.stdin.writable) {
              shell.stdin.write(msg.data)
            }
          } else if (
            msg.type === 'resize' &&
            typeof msg.cols === 'number' &&
            typeof msg.rows === 'number' &&
            Number.isInteger(msg.cols) &&
            Number.isInteger(msg.rows) &&
            msg.cols > 0 &&
            msg.cols <= 500 &&
            msg.rows > 0 &&
            msg.rows <= 200
          ) {
            void shellHandle.resize(msg.cols, msg.rows).catch(() => {})
          }
        } catch {
          // Ignore malformed control frames
        }
      })

      socket.on('close', cleanup)
      socket.on('error', cleanup)
    },
  )
}
