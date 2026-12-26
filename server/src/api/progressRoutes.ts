import { and, desc, eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import type { ServerConfig } from '../config/env.js'
import type { AppDb } from '../db/client.js'
import { submissions, userProgress } from '../db/schema.js'
import { createRequireUserPreHandler } from '../middleware/authMiddleware.js'
import type { SourceFileInput } from '../types/contracts.js'
import { validateSourceFiles } from '../utils/pathSecurity.js'

export async function registerProgressRoutes(
  app: FastifyInstance,
  deps: { config: ServerConfig; db: AppDb | null },
) {
  const requireUser = createRequireUserPreHandler(deps.config)

  app.get('/api/v1/progress', { preHandler: requireUser }, async (request, reply) => {
    if (!deps.db) {
      return reply.status(503).send({
        error: { code: 'DB_NOT_CONFIGURED', message: 'Database is not configured.' },
      })
    }

    const rows = await deps.db
      .select()
      .from(userProgress)
      .where(eq(userProgress.userId, request.authUser!.userId))

    const solvedSlugs = rows.filter((r) => r.solvedAt !== null).map((r) => r.problemSlug)
    const drafts: Record<string, SourceFileInput[]> = {}
    for (const row of rows) {
      if (row.draftFilesJson && row.draftFilesJson.length > 0) {
        drafts[row.problemSlug] = row.draftFilesJson
      }
    }

    return { solvedSlugs, drafts }
  })

  app.put<{
    Params: { problemSlug: string }
    Body: { files: SourceFileInput[] }
  }>(
    '/api/v1/progress/:problemSlug',
    {
      preHandler: requireUser,
      schema: {
        body: {
          type: 'object',
          required: ['files'],
          properties: {
            files: {
              type: 'array',
              minItems: 1,
              maxItems: 16,
              items: {
                type: 'object',
                required: ['path', 'content'],
                properties: {
                  path: { type: 'string', minLength: 1, maxLength: 128 },
                  content: { type: 'string' },
                },
              },
            },
          },
        },
      },
    },
    async (request, reply) => {
      if (!deps.db) {
        return reply.status(503).send({
          error: { code: 'DB_NOT_CONFIGURED', message: 'Database is not configured.' },
        })
      }

      const files = validateSourceFiles(request.body.files, deps.config.maxFileSizeBytes)
      const now = new Date()

      await deps.db
        .insert(userProgress)
        .values({
          userId: request.authUser!.userId,
          problemSlug: request.params.problemSlug,
          draftFilesJson: files,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [userProgress.userId, userProgress.problemSlug],
          set: {
            draftFilesJson: files,
            updatedAt: now,
          },
        })

      return { ok: true }
    },
  )

  app.get<{ Params: { problemSlug: string } }>(
    '/api/v1/problems/:problemSlug/submissions',
    { preHandler: requireUser },
    async (request, reply) => {
      if (!deps.db) {
        return reply.status(503).send({
          error: { code: 'DB_NOT_CONFIGURED', message: 'Database is not configured.' },
        })
      }

      const rows = await deps.db
        .select({
          id: submissions.id,
          problemSlug: submissions.problemSlug,
          status: submissions.status,
          validationPassed: submissions.validationPassed,
          checkResults: submissions.checkResultsJson,
          durationMs: submissions.durationMs,
          createdAt: submissions.createdAt,
        })
        .from(submissions)
        .where(
          and(
            eq(submissions.userId, request.authUser!.userId),
            eq(submissions.problemSlug, request.params.problemSlug),
          ),
        )
        .orderBy(desc(submissions.createdAt))
        .limit(20)

      return { submissions: rows }
    },
  )

  app.get('/api/v1/submissions', { preHandler: requireUser }, async (request, reply) => {
    if (!deps.db) {
      return reply.status(503).send({
        error: { code: 'DB_NOT_CONFIGURED', message: 'Database is not configured.' },
      })
    }

    const rows = await deps.db
      .select({
        id: submissions.id,
        problemSlug: submissions.problemSlug,
        status: submissions.status,
        validationPassed: submissions.validationPassed,
        durationMs: submissions.durationMs,
        createdAt: submissions.createdAt,
      })
      .from(submissions)
      .where(eq(submissions.userId, request.authUser!.userId))
      .orderBy(desc(submissions.createdAt))
      .limit(50)

    return { submissions: rows }
  })
}
