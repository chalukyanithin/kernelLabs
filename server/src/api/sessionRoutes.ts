import type { FastifyInstance } from 'fastify'
import type { ServerConfig } from '../config/env.js'
import type { ContainerProvider } from '../containers/containerProvider.js'
import type { ExecutionOrchestrator } from '../execution/executionOrchestrator.js'
import { createAuthPreHandler, extractSessionSecret } from '../middleware/authMiddleware.js'
import type { SessionManager } from '../sessions/sessionManager.js'
import { SessionError } from '../sessions/sessionManager.js'
import type { CreateSessionRequest, RunRequestBody } from '../types/contracts.js'
import { getValidator, isSupportedProblem } from '../validation/validatorRegistry.js'

export async function registerSessionRoutes(
  app: FastifyInstance,
  deps: {
    config: ServerConfig
    provider: ContainerProvider
    sessionManager: SessionManager
    orchestrator: ExecutionOrchestrator
  },
) {
  const authPreHandler = createAuthPreHandler(deps.config)

  app.post<{ Body: CreateSessionRequest }>(
    '/api/v1/sessions',
    {
      preHandler: authPreHandler,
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

      const result = await deps.sessionManager.createSession(problemSlug)
      return reply.status(201).send(result)
    },
  )

  app.get<{ Params: { id: string } }>(
    '/api/v1/sessions/:id',
    { preHandler: authPreHandler },
    async (request) => {
      const secret = extractSessionSecret(request)
      const session = deps.sessionManager.getSessionPublic(request.params.id, secret)
      return { session }
    },
  )

  app.post<{ Params: { id: string }; Body: RunRequestBody }>(
    '/api/v1/sessions/:id/run',
    {
      preHandler: authPreHandler,
      schema: {
        body: {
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
        },
      },
    },
    async (request) => {
      const secret = extractSessionSecret(request)
      const session = deps.sessionManager.getAuthorizedSession(request.params.id, secret)
      if (session.problemSlug !== request.body.problemSlug) {
        throw new SessionError(
          400,
          'SESSION_PROBLEM_MISMATCH',
          'Session belongs to a different problem.',
        )
      }

      const { response } = await deps.orchestrator.compileAndRun(
        session,
        request.body.requestId,
        request.body.files,
        request.body.entrypoint,
        { runBinary: true },
      )
      return response
    },
  )

  app.post<{ Params: { id: string }; Body: RunRequestBody }>(
    '/api/v1/sessions/:id/submit',
    {
      preHandler: authPreHandler,
      schema: {
        body: {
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
        },
      },
    },
    async (request) => {
      const secret = extractSessionSecret(request)
      const session = deps.sessionManager.getAuthorizedSession(request.params.id, secret)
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

      const { compiled, response } = await deps.orchestrator.compileAndRun(
        session,
        request.body.requestId,
        request.body.files,
        request.body.entrypoint,
        { runBinary: false },
      )

      if (response) {
        return {
          ...response,
          validationPassed: false,
          checkResults: [
            {
              checkId: 'compile',
              label: 'Compiles cleanly with GCC (-Wall -Wextra -Werror)',
              status: 'failed' as const,
              expected: 'exitCode = 0',
              actual: `exitCode = ${compiled.compileResult.exitCode}`,
              message: 'Fix compilation errors before running problem checks.',
              durationMs: compiled.compileResult.durationMs,
            },
          ],
        }
      }

      session.inFlight = true
      session.state = 'running'
      try {
        return await validator.validate({
          config: deps.config,
          provider: deps.provider,
          session,
          requestId: request.body.requestId,
          compileResult: compiled.compileResult,
        })
      } finally {
        session.inFlight = false
        if (session.state === 'running') {
          session.state = 'ready'
        }
        session.lastActivityMs = Date.now()
      }
    },
  )

  app.delete<{ Params: { id: string } }>(
    '/api/v1/sessions/:id',
    { preHandler: authPreHandler },
    async (request, reply) => {
      const secret = extractSessionSecret(request)
      await deps.sessionManager.destroySession(request.params.id, secret)
      return reply.status(204).send()
    },
  )
}
