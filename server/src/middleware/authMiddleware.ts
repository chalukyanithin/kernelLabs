import { timingSafeEqual } from 'node:crypto'
import type { FastifyReply, FastifyRequest } from 'fastify'
import {
  type AuthUser,
  SESSION_COOKIE_NAME,
  verifySessionJwt,
} from '../auth/sessionJwt.js'
import type { ServerConfig } from '../config/env.js'

declare module 'fastify' {
  interface FastifyRequest {
    authUser?: AuthUser
  }
}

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

export async function resolveRequestAuthUser(
  request: FastifyRequest,
  config: ServerConfig,
): Promise<AuthUser | null> {
  if (request.authUser) return request.authUser

  const cookieToken = request.cookies?.[SESSION_COOKIE_NAME]
  if (cookieToken) {
    const user = await verifySessionJwt(cookieToken, config.sessionJwtSecret)
    if (user) {
      request.authUser = user
      return user
    }
  }

  const auth = request.headers.authorization
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
    const bearer = auth.slice('Bearer '.length).trim()
    const user = await verifySessionJwt(bearer, config.sessionJwtSecret)
    if (user) {
      request.authUser = user
      return user
    }
  }

  return null
}

export function createAuthPreHandler(config: ServerConfig) {
  return async function authPreHandler(request: FastifyRequest, reply: FastifyReply) {
    const user = await resolveRequestAuthUser(request, config)
    if (user) return

    if (config.requireAuth) {
      return reply.status(401).send({
        error: {
          code: 'AUTH_REQUIRED',
          message: 'Authentication is required on this server.',
        },
      })
    }

    const token = extractBearerOrHeaderToken(request)
    if (!isValidDevToken(token, config.authToken)) {
      return reply.status(401).send({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Missing or invalid access credentials.',
        },
      })
    }
  }
}

export function createRequireUserPreHandler(config: ServerConfig) {
  return async function requireUserPreHandler(request: FastifyRequest, reply: FastifyReply) {
    const user = await resolveRequestAuthUser(request, config)
    if (!user) {
      return reply.status(401).send({
        error: {
          code: 'AUTH_REQUIRED',
          message: 'Google sign-in is required for this operation.',
        },
      })
    }
  }
}

export function createRequireAdminPreHandler(config: ServerConfig) {
  return async function requireAdminPreHandler(request: FastifyRequest, reply: FastifyReply) {
    const user = await resolveRequestAuthUser(request, config)
    if (!user) {
      return reply.status(401).send({
        error: {
          code: 'AUTH_REQUIRED',
          message: 'Authentication is required.',
        },
      })
    }
    if (user.role !== 'admin') {
      return reply.status(403).send({
        error: {
          code: 'ADMIN_REQUIRED',
          message: 'Administrator privileges are required for this endpoint.',
        },
      })
    }
  }
}
