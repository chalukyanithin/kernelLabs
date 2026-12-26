import type { FastifyReply, FastifyRequest } from 'fastify'

interface RateBucket {
  count: number
  resetAtMs: number
}

export interface RateLimitOptions {
  keyPrefix: string
  windowMs: number
  maxRequests: number
}

/**
 * Per-user (or per-IP when unauthenticated) fixed-window rate limiter.
 */
export function createRateLimiter(options: RateLimitOptions) {
  const buckets = new Map<string, RateBucket>()

  return async function rateLimitPreHandler(request: FastifyRequest, reply: FastifyReply) {
    const now = Date.now()
    if (buckets.size > 5000) {
      for (const [k, v] of buckets.entries()) {
        if (v.resetAtMs <= now) buckets.delete(k)
      }
    }

    const identity = request.authUser?.userId ?? request.ip ?? 'unknown'
    const key = `${options.keyPrefix}:${identity}`
    const existing = buckets.get(key)

    if (!existing || existing.resetAtMs <= now) {
      buckets.set(key, { count: 1, resetAtMs: now + options.windowMs })
      return
    }

    if (existing.count >= options.maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAtMs - now) / 1000))
      reply.header('Retry-After', String(retryAfterSec))
      return reply.status(429).send({
        error: {
          code: 'RATE_LIMITED',
          message: `Too many requests. Retry after ${retryAfterSec}s.`,
        },
      })
    }

    existing.count += 1
  }
}
