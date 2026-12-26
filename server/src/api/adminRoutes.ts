import { count, isNotNull } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import type { ServerConfig } from '../config/env.js'
import type { AppDb } from '../db/client.js'
import { submissions, userProgress, users } from '../db/schema.js'
import { createRequireAdminPreHandler } from '../middleware/authMiddleware.js'
import type { SessionManager } from '../sessions/sessionManager.js'

export async function registerAdminRoutes(
  app: FastifyInstance,
  deps: { config: ServerConfig; sessionManager: SessionManager; db: AppDb | null },
) {
  const requireAdmin = createRequireAdminPreHandler(deps.config)

  app.get('/api/v1/admin/stats', { preHandler: requireAdmin }, async () => {
    const metrics = deps.sessionManager.getMetrics()
    let totals: { users: number; submissions: number; solvedProgress: number } | null = null

    if (deps.db) {
      const [uCount] = await deps.db.select({ value: count() }).from(users)
      const [sCount] = await deps.db.select({ value: count() }).from(submissions)
      const [pCount] = await deps.db
        .select({ value: count() })
        .from(userProgress)
        .where(isNotNull(userProgress.solvedAt))

      totals = {
        users: Number(uCount?.value ?? 0),
        submissions: Number(sCount?.value ?? 0),
        solvedProgress: Number(pCount?.value ?? 0),
      }
    }

    return {
      ...metrics,
      requireAuth: deps.config.requireAuth,
      executionProvider: deps.config.executionProvider,
      dbConnected: Boolean(deps.db),
      totals,
    }
  })
}
