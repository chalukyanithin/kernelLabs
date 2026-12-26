import { createHash, randomBytes } from 'node:crypto'
import { eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import {
  SESSION_COOKIE_NAME,
  signSessionJwt,
  verifyGoogleIdToken,
} from '../auth/sessionJwt.js'
import type { ServerConfig } from '../config/env.js'
import type { AppDb } from '../db/client.js'
import { users } from '../db/schema.js'
import { resolveRequestAuthUser } from '../middleware/authMiddleware.js'

interface PendingOAuthState {
  codeVerifier: string
  expiresAt: number
}

function toBase64Url(buf: Buffer): string {
  return buf.toString('base64').replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

function isHttpsOrigin(url: string): boolean {
  return url.startsWith('https://')
}

export async function registerAuthRoutes(
  app: FastifyInstance,
  deps: { config: ServerConfig; db: AppDb | null },
) {
  const pendingStates = new Map<string, PendingOAuthState>()

  const cleanupStates = () => {
    const now = Date.now()
    for (const [key, value] of pendingStates.entries()) {
      if (value.expiresAt <= now) pendingStates.delete(key)
    }
  }

  app.get('/api/v1/auth/me', async (request) => {
    const configured = Boolean(
      deps.config.googleClientId &&
        deps.config.googleClientSecret &&
        deps.config.googleRedirectUri,
    )
    const user = await resolveRequestAuthUser(request, deps.config)
    return {
      configured,
      authenticated: Boolean(user),
      user,
    }
  })

  app.post('/api/v1/auth/logout', async (_request, reply) => {
    const secure = isHttpsOrigin(deps.config.corsOrigin)
    reply.clearCookie(SESSION_COOKIE_NAME, {
      path: '/',
      httpOnly: true,
      sameSite: secure ? 'none' : 'lax',
      secure,
    })
    return { ok: true }
  })

  app.get('/api/v1/auth/google', async (_request, reply) => {
    if (
      !deps.config.googleClientId ||
      !deps.config.googleClientSecret ||
      !deps.config.googleRedirectUri
    ) {
      return reply.status(503).send({
        error: {
          code: 'OAUTH_NOT_CONFIGURED',
          message: 'Google OAuth is not configured on this server.',
        },
      })
    }

    cleanupStates()
    if (pendingStates.size >= 1000) {
      const oldestKey = pendingStates.keys().next().value
      if (oldestKey) pendingStates.delete(oldestKey)
    }

    const state = toBase64Url(randomBytes(24))
    const codeVerifier = toBase64Url(randomBytes(32))
    const codeChallenge = toBase64Url(createHash('sha256').update(codeVerifier).digest())

    pendingStates.set(state, {
      codeVerifier,
      expiresAt: Date.now() + 10 * 60 * 1000,
    })

    const params = new URLSearchParams({
      client_id: deps.config.googleClientId,
      redirect_uri: deps.config.googleRedirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
      access_type: 'online',
      prompt: 'select_account',
    })

    return reply.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`)
  })

  app.get<{ Querystring: { code?: string; state?: string; error?: string } }>(
    '/api/v1/auth/google/callback',
    async (request, reply) => {
      const { code, state, error } = request.query
      if (error) {
        return reply.redirect(`${deps.config.corsOrigin}/problems?authError=${encodeURIComponent(error)}`)
      }

      if (
        !deps.config.googleClientId ||
        !deps.config.googleClientSecret ||
        !deps.config.googleRedirectUri
      ) {
        return reply.status(503).send({
          error: {
            code: 'OAUTH_NOT_CONFIGURED',
            message: 'Google OAuth is not configured on this server.',
          },
        })
      }

      if (!code || !state) {
        return reply.status(400).send({
          error: { code: 'INVALID_OAUTH_CALLBACK', message: 'Missing OAuth code or state.' },
        })
      }

      const pending = pendingStates.get(state)
      pendingStates.delete(state)
      if (!pending || pending.expiresAt <= Date.now()) {
        return reply.status(400).send({
          error: { code: 'INVALID_OAUTH_STATE', message: 'OAuth state is invalid or expired.' },
        })
      }

      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: deps.config.googleClientId,
          client_secret: deps.config.googleClientSecret,
          redirect_uri: deps.config.googleRedirectUri,
          grant_type: 'authorization_code',
          code_verifier: pending.codeVerifier,
        }),
      })

      if (!tokenRes.ok) {
        return reply.redirect(`${deps.config.corsOrigin}/problems?authError=token_exchange_failed`)
      }

      const tokenJson = (await tokenRes.json()) as { id_token?: string }
      if (!tokenJson.id_token) {
        return reply.redirect(`${deps.config.corsOrigin}/problems?authError=missing_id_token`)
      }

      const identity = await verifyGoogleIdToken(tokenJson.id_token, deps.config.googleClientId)

      const isConfiguredAdmin = deps.config.adminEmails.includes(identity.email.toLowerCase())
      let sessionUser: {
        userId: string
        email: string
        name: string
        role: 'learner' | 'admin'
        avatarUrl: string | null
      }

      if (deps.db) {
        const existing = await deps.db
          .select()
          .from(users)
          .where(eq(users.googleSub, identity.sub))
          .limit(1)

        let userRecord = existing[0]
        if (!userRecord) {
          const inserted = await deps.db
            .insert(users)
            .values({
              googleSub: identity.sub,
              email: identity.email,
              name: identity.name,
              avatarUrl: identity.picture ?? null,
              role: isConfiguredAdmin ? 'admin' : 'learner',
            })
            .returning()
          userRecord = inserted[0]
        } else {
          const nextRole = isConfiguredAdmin ? 'admin' : userRecord.role
          const updated = await deps.db
            .update(users)
            .set({
              email: identity.email,
              name: identity.name,
              avatarUrl: identity.picture ?? null,
              role: nextRole,
              updatedAt: new Date(),
            })
            .where(eq(users.id, userRecord.id))
            .returning()
          userRecord = updated[0]
        }

        sessionUser = {
          userId: userRecord.id,
          email: userRecord.email,
          name: userRecord.name,
          role: userRecord.role === 'admin' ? 'admin' : 'learner',
          avatarUrl: userRecord.avatarUrl,
        }
      } else {
        sessionUser = {
          userId: `google-${identity.sub}`,
          email: identity.email,
          name: identity.name,
          role: isConfiguredAdmin ? 'admin' : 'learner',
          avatarUrl: identity.picture ?? null,
        }
      }

      const sessionJwt = await signSessionJwt(sessionUser, deps.config.sessionJwtSecret)

      const secure = isHttpsOrigin(deps.config.corsOrigin)
      reply.setCookie(SESSION_COOKIE_NAME, sessionJwt, {
        path: '/',
        httpOnly: true,
        sameSite: secure ? 'none' : 'lax',
        secure,
        maxAge: 7 * 24 * 60 * 60,
      })

      return reply.redirect(`${deps.config.corsOrigin}/problems`)
    },
  )
}
