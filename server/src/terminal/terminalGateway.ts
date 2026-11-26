import type { FastifyInstance } from 'fastify'
import type { ServerConfig } from '../config/env.js'
import type { ContainerProvider } from '../containers/containerProvider.js'
import { isValidDevToken } from '../middleware/authMiddleware.js'
import type { SessionManager } from '../sessions/sessionManager.js'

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
    (socket, request) => {
      const { token, secret } = request.query

      if (!isValidDevToken(token, deps.config.authToken)) {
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
        session = deps.sessionManager.getAuthorizedSession(request.params.id, secret)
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

      if (!session.containerId) {
        socket.send(
          JSON.stringify({
            type: 'status',
            state: 'failed',
            message: 'Container is not provisioned yet.',
          }),
        )
        socket.close(1011, 'Container unavailable')
        return
      }

      const shell = deps.provider.spawnInteractiveShell(session.containerId)

      socket.send(
        JSON.stringify({
          type: 'status',
          state: 'ready',
          message: `Connected to ${session.environmentLabel}`,
        }),
      )

      const sendOutput = (chunk: Buffer) => {
        if (socket.readyState === 1) {
          socket.send(JSON.stringify({ type: 'output', data: chunk.toString('utf8') }))
        }
      }

      shell.stdout.on('data', sendOutput)
      shell.stderr.on('data', sendOutput)

      shell.on('close', () => {
        if (socket.readyState === 1) {
          socket.send(
            JSON.stringify({
              type: 'status',
              state: 'disconnected',
              message: 'Container shell exited.',
            }),
          )
          socket.close(1000, 'Shell exited')
        }
      })

      socket.on('message', (raw: Buffer | string) => {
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
          shell.kill('SIGKILL')
          socket.close(1000, 'Session expired')
          return
        }

        const text = typeof raw === 'string' ? raw : raw.toString('utf8')
        try {
          const msg = JSON.parse(text) as ClientTerminalMessage
          if (msg.type === 'input' && typeof msg.data === 'string') {
            shell.stdin.write(msg.data)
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
            // Apply PTY dimensions inside container using stty without interpolating untrusted strings
            if (session.containerId) {
              void deps.provider
                .execCommand(
                  session.containerId,
                  ['stty', 'cols', String(msg.cols), 'rows', String(msg.rows)],
                  { timeoutMs: 1000, maxOutputBytes: 256 },
                )
                .catch(() => {})
            }
          }
        } catch {
          // Ignore malformed control frames
        }
      })

      socket.on('close', () => {
        try {
          shell.kill('SIGKILL')
        } catch {
          // Ignore
        }
      })
    },
  )
}
