import { readFileSync } from 'node:fs'
import path from 'node:path'
import { buildApp } from './app.js'
import { loadConfig } from './config/env.js'
import { DockerContainerProvider } from './containers/dockerContainerProvider.js'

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

async function main() {
  const config = loadConfig()
  const provider = new DockerContainerProvider(config)
  const { app, sessionManager } = await buildApp(config, provider)

  try {
    const orphansRemoved = await sessionManager.reconcileOrphans()
    if (orphansRemoved > 0) {
      app.log.info({ orphansRemoved }, 'Cleaned up orphaned KernelArena containers from previous run')
    }
  } catch (err) {
    app.log.warn(
      { err: err instanceof Error ? err.message : String(err) },
      'Docker orphan reconciliation skipped (Docker CLI/daemon unavailable at startup)',
    )
  }

  sessionManager.startSweeper()

  const shutdown = async () => {
    sessionManager.stopSweeper()
    await sessionManager.destroyAll()
    await app.close()
    process.exit(0)
  }

  process.on('SIGINT', () => void shutdown())
  process.on('SIGTERM', () => void shutdown())

  await app.listen({ host: config.host, port: config.port })
}

main().catch((err) => {
  console.error('Failed to start KernelArena execution server:', err)
  process.exit(1)
})
