import { createRemoteJWKSet, jwtVerify, SignJWT } from 'jose'

export type UserRole = 'learner' | 'admin'

export interface AuthUser {
  userId: string
  email: string
  name: string
  role: UserRole
  avatarUrl?: string | null
}

export const SESSION_COOKIE_NAME = 'ka_session'

const GOOGLE_JWKS = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'))

export async function signSessionJwt(user: AuthUser, secret: string): Promise<string> {
  const key = new TextEncoder().encode(secret)
  return new SignJWT({
    email: user.email,
    name: user.name,
    role: user.role,
    avatarUrl: user.avatarUrl ?? null,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.userId)
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(key)
}

export async function verifySessionJwt(token: string, secret: string): Promise<AuthUser | null> {
  try {
    const key = new TextEncoder().encode(secret)
    const { payload } = await jwtVerify(token, key, { algorithms: ['HS256'] })
    if (!payload.sub || typeof payload.email !== 'string' || typeof payload.name !== 'string') {
      return null
    }
    const role: UserRole = payload.role === 'admin' ? 'admin' : 'learner'
    return {
      userId: payload.sub,
      email: payload.email,
      name: payload.name,
      role,
      avatarUrl: typeof payload.avatarUrl === 'string' ? payload.avatarUrl : null,
    }
  } catch {
    return null
  }
}

export interface GoogleIdentity {
  sub: string
  email: string
  name: string
  picture?: string
}

export async function verifyGoogleIdToken(
  idToken: string,
  clientId: string,
): Promise<GoogleIdentity> {
  const { payload } = await jwtVerify(idToken, GOOGLE_JWKS, {
    issuer: ['https://accounts.google.com', 'accounts.google.com'],
    audience: clientId,
  })

  if (!payload.sub || typeof payload.email !== 'string') {
    throw new Error('Google ID token missing subject or email.')
  }

  return {
    sub: payload.sub,
    email: payload.email,
    name: typeof payload.name === 'string' && payload.name.length > 0 ? payload.name : payload.email,
    picture: typeof payload.picture === 'string' ? payload.picture : undefined,
  }
}
