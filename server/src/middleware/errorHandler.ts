import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify'
import { SessionError } from '../sessions/sessionManager.js'
import { PathValidationError } from '../utils/pathSecurity.js'

export function registerErrorHandler(
  error: FastifyError,
  _request: FastifyRequest,
  reply: FastifyReply,
) {
  if (error instanceof SessionError) {
    return reply.status(error.statusCode).send({
      error: {
        code: error.code,
        message: error.message,
      },
    })
  }

  if (error instanceof PathValidationError) {
    return reply.status(400).send({
      error: {
        code: 'INVALID_SOURCE_PATH',
        message: error.message,
      },
    })
  }

  if (error.validation) {
    return reply.status(400).send({
      error: {
        code: 'INVALID_REQUEST_BODY',
        message: 'Request body failed schema validation.',
      },
    })
  }

  // Never expose internal stack traces or host paths to clients
  return reply.status(error.statusCode && error.statusCode >= 400 ? error.statusCode : 500).send({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected server error occurred.',
    },
  })
}
