import { buildApp } from './app.js'
import { loadConfig } from './config/env.js'
import { DockerContainerProvider } from './containers/dockerContainerProvider.js'

async function main() {
  const config = loadConfig()
  const provider = new DockerContainerProvider(config)
  const { app, sessionManager } = await buildApp(config, provider)

  const orphansRemoved = await sessionManager.reconcileOrphans()
  if (orphansRemoved > 0) {
    app.log.info({ orphansRemoved }, 'Cleaned up orphaned KernelArena containers from previous run')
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
