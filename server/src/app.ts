import cookie from '@fastify/cookie'
import cors from '@fastify/cors'
import websocket from '@fastify/websocket'
import Fastify, { type FastifyInstance } from 'fastify'
import { registerAdminRoutes } from './api/adminRoutes.js'
import { registerAuthRoutes } from './api/authRoutes.js'
import { registerHealthRoutes } from './api/healthRoutes.js'
import { registerProgressRoutes } from './api/progressRoutes.js'
import { registerSessionRoutes } from './api/sessionRoutes.js'
import type { ServerConfig } from './config/env.js'
import type { ContainerProvider } from './containers/containerProvider.js'
import type { AppDb } from './db/client.js'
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
  db: AppDb | null = null,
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
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-ka-dev-token', 'x-ka-session-secret'],
  })

  await app.register(cookie)
  await app.register(websocket)

  app.setErrorHandler(registerErrorHandler)

  const sessionManager = new SessionManager(config, provider)
  const orchestrator = new ExecutionOrchestrator(config, provider, sessionManager)

  await registerHealthRoutes(app, config)
  await registerAuthRoutes(app, { config, db })
  await registerProgressRoutes(app, { config, db })
  await registerAdminRoutes(app, { config, sessionManager, db })
  await registerSessionRoutes(app, {
    config,
    provider,
    sessionManager,
    orchestrator,
    db,
  })
  await registerTerminalGateway(app, {
    config,
    provider,
    sessionManager,
  })

  return { app, sessionManager }
}
