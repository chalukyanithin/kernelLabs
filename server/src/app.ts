import cors from '@fastify/cors'
import websocket from '@fastify/websocket'
import Fastify, { type FastifyInstance } from 'fastify'
import { registerHealthRoutes } from './api/healthRoutes.js'
import { registerSessionRoutes } from './api/sessionRoutes.js'
import type { ServerConfig } from './config/env.js'
import type { ContainerProvider } from './containers/containerProvider.js'
import { ExecutionOrchestrator } from './execution/executionOrchestrator.js'
import { registerErrorHandler } from './middleware/errorHandler.js'
import { SessionManager } from './sessions/sessionManager.js'
import { registerTerminalGateway } from './terminal/terminalGateway.js'

export interface AppContext {
  app: FastifyInstance
  sessionManager: SessionManager
}

export async function buildApp(
  config: ServerConfig,
  provider: ContainerProvider,
): Promise<AppContext> {
  const app = Fastify({
    logger: {
      level: process.env.KA_LOG_LEVEL ?? 'info',
      redact: ['req.headers.authorization', 'req.headers["x-ka-dev-token"]', 'req.headers["x-ka-session-secret"]'],
      serializers: {
        req(request) {
          // Strip query strings from request logs so WebSocket token/secret never appear in logs
          const cleanUrl = request.url.split('?')[0]
          return {
            method: request.method,
            url: cleanUrl,
            hostname: request.hostname,
            remoteAddress: request.ip,
          }
        },
      },
    },
    bodyLimit: 1024 * 1024, // 1 MB max JSON payload
  })

  await app.register(cors, {
    origin: config.corsOrigin,
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-ka-dev-token', 'x-ka-session-secret'],
  })

  await app.register(websocket)

  app.setErrorHandler(registerErrorHandler)

  const sessionManager = new SessionManager(config, provider)
  const orchestrator = new ExecutionOrchestrator(config, provider, sessionManager)

  await registerHealthRoutes(app, config)
  await registerSessionRoutes(app, {
    config,
    provider,
    sessionManager,
    orchestrator,
  })
  await registerTerminalGateway(app, {
    config,
    provider,
    sessionManager,
  })

  return { app, sessionManager }
}
