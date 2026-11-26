import type { FastifyInstance } from 'fastify'
import type { ServerConfig } from '../config/env.js'

export async function registerHealthRoutes(app: FastifyInstance, config: ServerConfig) {
  app.get('/api/v1/health', async () => {
    return {
      status: 'ok',
      service: 'kernelarena-execution-server',
      version: '0.2.0',
      limits: {
        maxActiveSessions: config.maxActiveSessions,
        sessionMemoryMb: config.sessionMemoryMb,
        sessionCpuCount: config.sessionCpuCount,
        sessionPidsLimit: config.sessionPidsLimit,
        executionTimeoutMs: config.executionTimeoutMs,
      },
    }
  })
}
