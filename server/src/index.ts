import { readFileSync } from 'node:fs'
import path from 'node:path'
import { buildApp } from './app.js'
import { loadConfig } from './config/env.js'
import type { ContainerProvider } from './containers/containerProvider.js'
import { DockerContainerProvider } from './containers/dockerContainerProvider.js'
import {
  isDockerDaemonAvailable,
  isWslAvailable,
  WslContainerProvider,
} from './containers/wslContainerProvider.js'
import { createDatabase, type DatabaseHandle } from './db/client.js'

// Load server/.env if present in local development
try {
  const envPath = path.resolve(process.cwd(), '.env')
  const raw = readFileSync(envPath, 'utf8')
  for (const line of raw.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq > 0) {
      const k = trimmed.slice(0, eq).trim()
      const v = trimmed.slice(eq + 1).trim()
      if (!(k in process.env)) process.env[k] = v
    }
  }
} catch {
  // .env is optional
}

async function selectProvider(config: ReturnType<typeof loadConfig>): Promise<{
  provider: ContainerProvider
  mode: 'docker' | 'wsl'
}> {
  if (config.executionProvider === 'docker') {
    return { provider: new DockerContainerProvider(config), mode: 'docker' }
  }
  if (config.executionProvider === 'wsl') {
    return { provider: new WslContainerProvider(config), mode: 'wsl' }
  }

  if (await isDockerDaemonAvailable()) {
    return { provider: new DockerContainerProvider(config), mode: 'docker' }
  }
  if (process.platform === 'win32' && (await isWslAvailable(config.wslDistro))) {
    return { provider: new WslContainerProvider(config), mode: 'wsl' }
  }
  return { provider: new DockerContainerProvider(config), mode: 'docker' }
}

async function main() {
  const config = loadConfig()
  const { provider, mode } = await selectProvider(config)

  let dbHandle: DatabaseHandle | null = null
  if (config.databaseUrl) {
    try {
      dbHandle = await createDatabase(config.databaseUrl)
    } catch (err) {
      console.error(
        'PostgreSQL connection failed; starting without persistent DB/OAuth:',
        err instanceof Error ? err.message : String(err),
      )
    }
  }

  const { app, sessionManager } = await buildApp(config, provider, dbHandle?.db ?? null)

  if (dbHandle) {
    app.log.info('Connected to PostgreSQL and verified schema')
  }

  if (mode === 'wsl') {
    app.log.warn(
      { distro: config.wslDistro },
      'Docker daemon unavailable; using WSL2 local-dev fallback provider (no container namespace/cgroup isolation)',
    )
  }

  try {
    const orphansRemoved = await sessionManager.reconcileOrphans()
    if (orphansRemoved > 0) {
      app.log.info({ orphansRemoved }, 'Cleaned up orphaned KernelLabs workspaces from previous run')
    }
  } catch (err) {
    app.log.warn(
      { err: err instanceof Error ? err.message : String(err) },
      'Startup orphan reconciliation skipped (execution provider unavailable)',
    )
  }

  sessionManager.startSweeper()

  const shutdown = async () => {
    sessionManager.stopSweeper()
    await sessionManager.destroyAll()
    await app.close()
    if (dbHandle) await dbHandle.close()
    process.exit(0)
  }

  process.on('SIGINT', () => void shutdown())
  process.on('SIGTERM', () => void shutdown())
  process.on('unhandledRejection', (err) => {
    app.log.error(
      { err: err instanceof Error ? err.message : String(err) },
      'Unhandled promise rejection in execution server',
    )
  })

  await app.listen({ host: config.host, port: config.port })
}

main().catch((err) => {
  console.error('Failed to start KernelArena execution server:', err)
  process.exit(1)
})
