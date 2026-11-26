import { timingSafeEqual } from 'node:crypto'
import type { FastifyReply, FastifyRequest } from 'fastify'
import type { ServerConfig } from '../config/env.js'

export function isValidDevToken(provided: string | undefined, expected: string): boolean {
  if (!provided) return false
  const a = Buffer.from(provided, 'utf8')
  const b = Buffer.from(expected, 'utf8')
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

export function extractBearerOrHeaderToken(request: FastifyRequest): string | undefined {
  const headerToken = request.headers['x-ka-dev-token']
  if (typeof headerToken === 'string' && headerToken.length > 0) {
    return headerToken
  }
  const auth = request.headers.authorization
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
    return auth.slice('Bearer '.length).trim()
  }
  return undefined
}

export function extractSessionSecret(request: FastifyRequest): string | undefined {
  const secret = request.headers['x-ka-session-secret']
  return typeof secret === 'string' && secret.length > 0 ? secret : undefined
}

export function createAuthPreHandler(config: ServerConfig) {
  return async function authPreHandler(request: FastifyRequest, reply: FastifyReply) {
    const token = extractBearerOrHeaderToken(request)
    if (!isValidDevToken(token, config.authToken)) {
      return reply.status(401).send({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Missing or invalid local development access token.',
        },
      })
    }
  }
}
