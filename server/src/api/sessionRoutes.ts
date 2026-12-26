import type { FastifyInstance } from 'fastify'
import type { ServerConfig } from '../config/env.js'
import type { ContainerProvider } from '../containers/containerProvider.js'
import type { AppDb } from '../db/client.js'
import { memoryFallbackStore } from '../db/memoryStore.js'
import { submissions, userProgress } from '../db/schema.js'
import type { ExecutionOrchestrator } from '../execution/executionOrchestrator.js'
import { createAuthPreHandler, extractSessionSecret } from '../middleware/authMiddleware.js'
import { createRateLimiter } from '../middleware/rateLimit.js'
import type { SessionManager } from '../sessions/sessionManager.js'
import { SessionError } from '../sessions/sessionManager.js'
import type { CreateSessionRequest, RunRequestBody } from '../types/contracts.js'
import { getValidator, isSupportedProblem } from '../validation/validatorRegistry.js'

const RUN_BODY_SCHEMA = {
  type: 'object',
  required: ['requestId', 'problemSlug', 'entrypoint', 'files'],
  properties: {
    requestId: { type: 'string', minLength: 1, maxLength: 128 },
    problemSlug: { type: 'string', minLength: 1, maxLength: 80 },
    entrypoint: { type: 'string', minLength: 1, maxLength: 128 },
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
} as const

export async function registerSessionRoutes(
  app: FastifyInstance,
  deps: {
    config: ServerConfig
    provider: ContainerProvider
    sessionManager: SessionManager
    orchestrator: ExecutionOrchestrator
    db?: AppDb | null
  },
) {
  const authPreHandler = createAuthPreHandler(deps.config)
  const createSessionLimiter = createRateLimiter({
    keyPrefix: 'create-session',
    windowMs: 60_000,
    maxRequests: 20,
  })
  const execLimiter = createRateLimiter({
    keyPrefix: 'exec',
    windowMs: 60_000,
    maxRequests: 40,
  })

  app.get('/api/v1/sessions', { preHandler: authPreHandler }, async (request) => {
    const ownerId = request.authUser?.userId ?? null
    return { sessions: deps.sessionManager.listSessionsForOwner(ownerId) }
  })

  app.post<{ Body: CreateSessionRequest }>(
    '/api/v1/sessions',
    {
      preHandler: [authPreHandler, createSessionLimiter],
      schema: {
        body: {
          type: 'object',
          required: ['problemSlug'],
          properties: {
            problemSlug: { type: 'string', minLength: 1, maxLength: 80 },
          },
        },
      },
    },
    async (request, reply) => {
      const { problemSlug } = request.body
      if (!isSupportedProblem(problemSlug)) {
        throw new SessionError(
          400,
          'PROBLEM_NOT_AVAILABLE',
          `Challenge '${problemSlug}' is preview-only and does not have live execution enabled yet.`,
        )
      }

      const ownerId = request.authUser?.userId ?? null
      const result = await deps.sessionManager.createSession(problemSlug, ownerId)
      return reply.status(201).send(result)
    },
  )

  app.get<{ Params: { id: string } }>(
    '/api/v1/sessions/:id',
    { preHandler: authPreHandler },
    async (request) => {
      const secret = extractSessionSecret(request)
      const ownerId = request.authUser?.userId ?? null
      const session = deps.sessionManager.getSessionPublic(request.params.id, secret, ownerId)
      return { session }
    },
  )

  app.post<{ Params: { id: string }; Body: RunRequestBody }>(
    '/api/v1/sessions/:id/run',
    { preHandler: [authPreHandler, execLimiter], schema: { body: RUN_BODY_SCHEMA } },
    async (request) => {
      const secret = extractSessionSecret(request)
      const ownerId = request.authUser?.userId ?? null
      const session = deps.sessionManager.getAuthorizedSession(request.params.id, secret, ownerId)
      if (session.problemSlug !== request.body.problemSlug) {
        throw new SessionError(
          400,
          'SESSION_PROBLEM_MISMATCH',
          'Session belongs to a different problem.',
        )
      }

      return deps.orchestrator.runInPlayground(
        session,
        request.body.requestId,
        request.body.files,
        request.body.entrypoint,
      )
    },
  )

  app.post<{ Params: { id: string }; Body: RunRequestBody }>(
    '/api/v1/sessions/:id/submit',
    { preHandler: [authPreHandler, execLimiter], schema: { body: RUN_BODY_SCHEMA } },
    async (request) => {
      const oauthConfigured = Boolean(
        deps.config.googleClientId &&
          deps.config.googleClientSecret &&
          deps.config.googleRedirectUri,
      )
      if ((deps.config.requireAuth || deps.db || oauthConfigured) && !request.authUser) {
        throw new SessionError(
          401,
          'AUTH_REQUIRED',
          'Sign in with Google to submit solutions and record solved problems.',
        )
      }

      const secret = extractSessionSecret(request)
      const ownerId = request.authUser?.userId ?? null
      const session = deps.sessionManager.getAuthorizedSession(request.params.id, secret, ownerId)
      if (session.problemSlug !== request.body.problemSlug) {
        throw new SessionError(
          400,
          'SESSION_PROBLEM_MISMATCH',
          'Session belongs to a different problem.',
        )
      }

      const validator = getValidator(session.problemSlug)
      if (!validator) {
        throw new SessionError(
          400,
          'PROBLEM_NOT_AVAILABLE',
          'No authoritative validator is registered for this problem.',
        )
      }

      const result = await deps.orchestrator.gradeSubmission(
        session,
        request.body.requestId,
        request.body.files,
        request.body.entrypoint,
        validator,
      )

      if (request.authUser) {
        if (deps.db) {
          const now = new Date()
          await deps.db.insert(submissions).values({
            userId: request.authUser.userId,
            problemSlug: session.problemSlug,
            status: result.status,
            validationPassed: Boolean(result.validationPassed),
            checkResultsJson: result.checkResults ?? [],
            filesJson: request.body.files,
            durationMs: result.durationMs ?? null,
          })

          if (result.validationPassed) {
            await deps.db
              .insert(userProgress)
              .values({
                userId: request.authUser.userId,
                problemSlug: session.problemSlug,
                solvedAt: now,
                draftFilesJson: request.body.files,
                updatedAt: now,
              })
              .onConflictDoUpdate({
                target: [userProgress.userId, userProgress.problemSlug],
                set: {
                  solvedAt: now,
                  draftFilesJson: request.body.files,
                  updatedAt: now,
                },
              })
          }
        } else {
          memoryFallbackStore.recordSubmission({
            userId: request.authUser.userId,
            problemSlug: session.problemSlug,
            status: result.status,
            validationPassed: Boolean(result.validationPassed),
            checkResults: result.checkResults ?? [],
            files: request.body.files,
            durationMs: result.durationMs ?? null,
          })
        }
      }

      return result
    },
  )

  app.delete<{ Params: { id: string } }>(
    '/api/v1/sessions/:id',
    { preHandler: authPreHandler },
    async (request, reply) => {
      const secret = extractSessionSecret(request)
      const ownerId = request.authUser?.userId ?? null
      await deps.sessionManager.deleteAuthorizedSession(request.params.id, secret, ownerId)
      return reply.status(204).send()
    },
  )
}
