export type ExecutionProviderMode = 'auto' | 'docker' | 'wsl'

export interface ServerConfig {
  host: string
  port: number
  corsOrigin: string
  authToken: string
  executionProvider: ExecutionProviderMode
  wslDistro: string
  dockerImage: string
  maxActiveSessions: number
  maxTotalContainers: number
  sessionMemoryMb: number
  sessionCpuCount: number
  sessionPidsLimit: number
  executionTimeoutMs: number
  submissionTotalTimeoutMs: number
  sessionIdleTimeoutMs: number
  sessionMaxLifetimeMs: number
  maxFileSizeBytes: number
  maxOutputBytes: number
  wsMaxConnectionsPerSession: number
  wsMaxInputBytes: number
  requireAuth: boolean
  adminEmails: string[]
  databaseUrl?: string
  googleClientId?: string
  googleClientSecret?: string
  googleRedirectUri?: string
  sessionJwtSecret: string
}

function intEnv(name: string, fallback: number): number {
  const raw = process.env[name]
  if (!raw) return fallback
  const parsed = Number.parseInt(raw, 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

function floatEnv(name: string, fallback: number): number {
  const raw = process.env[name]
  if (!raw) return fallback
  const parsed = Number.parseFloat(raw)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

export function loadConfig(): ServerConfig {
  const maxActiveSessions = intEnv('KA_MAX_ACTIVE_SESSIONS', 3)
  const rawProvider = (process.env.KA_EXECUTION_PROVIDER ?? 'auto').toLowerCase()
  const executionProvider: ExecutionProviderMode =
    rawProvider === 'docker' || rawProvider === 'wsl' ? rawProvider : 'auto'
  return {
    host: process.env.KA_HOST ?? '127.0.0.1',
    port: intEnv('KA_PORT', 4000),
    corsOrigin: process.env.KA_CORS_ORIGIN ?? 'http://localhost:5173',
    authToken: process.env.KA_DEV_TOKEN ?? 'kernelarena-local-dev-token',
    executionProvider,
    wslDistro: process.env.KA_WSL_DISTRO ?? 'Ubuntu',
    dockerImage: process.env.KA_DOCKER_IMAGE ?? 'kernelarena-sandbox:bookworm-v1',
    maxActiveSessions,
    maxTotalContainers: intEnv('KA_MAX_TOTAL_CONTAINERS', maxActiveSessions * 2),
    sessionMemoryMb: intEnv('KA_SESSION_MEMORY_MB', 256),
    sessionCpuCount: floatEnv('KA_SESSION_CPU_COUNT', 0.5),
    sessionPidsLimit: intEnv('KA_SESSION_PIDS_LIMIT', 64),
    executionTimeoutMs: intEnv('KA_EXECUTION_TIMEOUT_MS', 5000),
    submissionTotalTimeoutMs: intEnv('KA_SUBMISSION_TOTAL_TIMEOUT_MS', 15000),
    sessionIdleTimeoutMs: intEnv('KA_SESSION_IDLE_TIMEOUT_MS', 5 * 60 * 1000),
    sessionMaxLifetimeMs: intEnv('KA_SESSION_MAX_LIFETIME_MS', 15 * 60 * 1000),
    maxFileSizeBytes: intEnv('KA_MAX_FILE_SIZE_BYTES', 64 * 1024),
    maxOutputBytes: intEnv('KA_MAX_OUTPUT_BYTES', 64 * 1024),
    wsMaxConnectionsPerSession: intEnv('KA_WS_MAX_CONN_PER_SESSION', 2),
    wsMaxInputBytes: intEnv('KA_WS_MAX_INPUT_BYTES', 4096),
    requireAuth: (process.env.KA_REQUIRE_AUTH ?? '').toLowerCase() === 'true',
    adminEmails: (process.env.KA_ADMIN_EMAILS ?? '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
    databaseUrl: process.env.DATABASE_URL?.trim() || undefined,
    googleClientId: process.env.GOOGLE_CLIENT_ID?.trim() || undefined,
    googleClientSecret: process.env.GOOGLE_CLIENT_SECRET?.trim() || undefined,
    googleRedirectUri: process.env.GOOGLE_REDIRECT_URI?.trim() || undefined,
    sessionJwtSecret:
      process.env.SESSION_JWT_SECRET?.trim() || 'kernellabs-local-dev-session-secret-change-me',
  }
}
