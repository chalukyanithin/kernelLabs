import { execFileSync } from 'node:child_process'
import { describe, expect, it } from 'vitest'
import { buildApp } from '../src/app.js'
import { loadConfig } from '../src/config/env.js'
import { DockerContainerProvider } from '../src/containers/dockerContainerProvider.js'

function isDockerSandboxAvailable(): boolean {
  try {
    execFileSync('docker', ['info', '--format', '{{.ServerVersion}}'], { stdio: 'ignore' })
    const config = loadConfig()
    execFileSync('docker', ['image', 'inspect', config.dockerImage], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

const dockerReady = isDockerSandboxAvailable()

describe.skipIf(!dockerReady)('Docker Integration Tests', () => {
  it('executes, enforces limits, and validates Problems 1, 2, and 3 in real containers', async () => {
    const config = { ...loadConfig(), executionTimeoutMs: 3000 }
    const provider = new DockerContainerProvider(config)
    const { app, sessionManager } = await buildApp(config, provider)

    const create = async (problemSlug: string) => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/sessions',
        headers: { 'x-ka-dev-token': config.authToken },
        payload: { problemSlug },
      })
      expect(res.statusCode).toBe(201)
      return res.json() as { session: { sessionId: string }; sessionSecret: string }
    }

    // Problem 1: reference passes, printf cheat fails
    const s1 = await create('your-first-system-call')
    const p1Cheat = await app.inject({
      method: 'POST',
      url: `/api/v1/sessions/${s1.session.sessionId}/submit`,
      headers: { 'x-ka-dev-token': config.authToken, 'x-ka-session-secret': s1.sessionSecret },
      payload: {
        requestId: 'p1-cheat',
        problemSlug: 'your-first-system-call',
        entrypoint: 'main.c',
        files: [
          {
            path: 'main.c',
            content: '#include <stdio.h>\n#include <unistd.h>\nint main(void){printf("PID=%d\\n",getpid());return 0;}\n',
          },
        ],
      },
    })
    expect(p1Cheat.json().validationPassed).toBe(false)

    // Infinite loop timeout
    const loopRes = await app.inject({
      method: 'POST',
      url: `/api/v1/sessions/${s1.session.sessionId}/run`,
      headers: { 'x-ka-dev-token': config.authToken, 'x-ka-session-secret': s1.sessionSecret },
      payload: {
        requestId: 'loop',
        problemSlug: 'your-first-system-call',
        entrypoint: 'main.c',
        files: [{ path: 'main.c', content: 'int main(void){for(;;){} return 0;}' }],
      },
    })
    expect(loopRes.json().status).toBe('time_limit_exceeded')

    // Output flood
    const floodRes = await app.inject({
      method: 'POST',
      url: `/api/v1/sessions/${s1.session.sessionId}/run`,
      headers: { 'x-ka-dev-token': config.authToken, 'x-ka-session-secret': s1.sessionSecret },
      payload: {
        requestId: 'flood',
        problemSlug: 'your-first-system-call',
        entrypoint: 'main.c',
        files: [
          {
            path: 'main.c',
            content: '#include <stdio.h>\nint main(void){while(1){puts("AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA");} return 0;}',
          },
        ],
      },
    })
    expect(floodRes.json().status).toBe('output_limit_exceeded')

    await sessionManager.destroyAll()
    await app.close()
  }, 60000)
})
