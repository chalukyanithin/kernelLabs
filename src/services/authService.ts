export interface AuthUser {
  userId: string
  email: string
  name: string
  avatarUrl?: string | null
}

export interface AuthStateResponse {
  configured: boolean
  authenticated: boolean
  user: AuthUser | null
}

export interface RemoteProgressResponse {
  solvedSlugs: string[]
  drafts: Record<string, Array<{ path: string; content: string }>>
}

export interface SubmissionRecord {
  id: string
  problemSlug: string
  status: string
  validationPassed: boolean
  durationMs: number | null
  createdAt: string
}

function getApiBaseUrl(): string | null {
  const raw = import.meta.env.VITE_EXECUTION_API_URL as string | undefined
  if (!raw || raw.trim().length === 0) return null
  return raw.trim().replace(/\/+$/, '')
}

export function getGoogleLoginUrl(): string | null {
  const base = getApiBaseUrl()
  return base ? `${base}/api/v1/auth/google` : null
}

export async function fetchAuthState(): Promise<AuthStateResponse> {
  const base = getApiBaseUrl()
  if (!base) {
    return { configured: false, authenticated: false, user: null }
  }
  try {
    const res = await fetch(`${base}/api/v1/auth/me`, {
      credentials: 'include',
    })
    if (!res.ok) {
      return { configured: false, authenticated: false, user: null }
    }
    return (await res.json()) as AuthStateResponse
  } catch {
    return { configured: false, authenticated: false, user: null }
  }
}

export async function logoutSession(): Promise<void> {
  const base = getApiBaseUrl()
  if (!base) return
  await fetch(`${base}/api/v1/auth/logout`, {
    method: 'POST',
    credentials: 'include',
  }).catch(() => {
    // ignore
  })
}

export async function fetchRemoteProgress(): Promise<RemoteProgressResponse | null> {
  const base = getApiBaseUrl()
  if (!base) return null
  try {
    const res = await fetch(`${base}/api/v1/progress`, {
      credentials: 'include',
    })
    if (!res.ok) return null
    return (await res.json()) as RemoteProgressResponse
  } catch {
    return null
  }
}

export async function fetchProblemSubmissions(problemSlug: string): Promise<SubmissionRecord[]> {
  const base = getApiBaseUrl()
  if (!base) return []
  try {
    const res = await fetch(`${base}/api/v1/problems/${encodeURIComponent(problemSlug)}/submissions`, {
      credentials: 'include',
    })
    if (!res.ok) return []
    const json = (await res.json()) as { submissions?: SubmissionRecord[] }
    return json.submissions ?? []
  } catch {
    return []
  }
}
