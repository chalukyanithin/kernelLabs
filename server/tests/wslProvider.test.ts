import { describe, expect, it } from 'vitest'
import { loadConfig } from '../src/config/env.js'
import { rewriteWslArg } from '../src/containers/wslContainerProvider.js'

describe('WSL Container Provider helpers', () => {
  it('rewrites container paths to session-scoped WSL paths', () => {
    const root = '/tmp/ka-wsl/ka-wsl-grading-abc123'
    const tools = '/tmp/ka-tools'

    expect(rewriteWslArg('/workspace/main.c', root, tools)).toBe(
      '/tmp/ka-wsl/ka-wsl-grading-abc123/workspace/main.c',
    )
    expect(rewriteWslArg('/workspace', root, tools)).toBe(
      '/tmp/ka-wsl/ka-wsl-grading-abc123/workspace',
    )
    expect(rewriteWslArg('cd /workspace && ls -la', root, tools)).toBe(
      'cd /tmp/ka-wsl/ka-wsl-grading-abc123/workspace && ls -la',
    )
    expect(rewriteWslArg('LD_PRELOAD=/usr/local/lib/libka_audit.so', root, tools)).toBe(
      'LD_PRELOAD=/tmp/ka-tools/libka_audit.so',
    )
    expect(rewriteWslArg('KA_AUDIT_FILE=/tmp/ka_audit_run1.log', root, tools)).toBe(
      'KA_AUDIT_FILE=/tmp/ka-wsl/ka-wsl-grading-abc123/tmp/ka_audit_run1.log',
    )
    expect(rewriteWslArg('/usr/local/bin/ka-pty', root, tools)).toBe('/tmp/ka-tools/ka-pty')
  })

  it('defaults executionProvider to auto and wslDistro to Ubuntu', () => {
    const prevProvider = process.env.KA_EXECUTION_PROVIDER
    const prevDistro = process.env.KA_WSL_DISTRO
    delete process.env.KA_EXECUTION_PROVIDER
    delete process.env.KA_WSL_DISTRO

    try {
      const cfg = loadConfig()
      expect(cfg.executionProvider).toBe('auto')
      expect(cfg.wslDistro).toBe('Ubuntu')
    } finally {
      if (prevProvider !== undefined) process.env.KA_EXECUTION_PROVIDER = prevProvider
      if (prevDistro !== undefined) process.env.KA_WSL_DISTRO = prevDistro
    }
  })

  it('parses explicit executionProvider values', () => {
    const prevProvider = process.env.KA_EXECUTION_PROVIDER
    process.env.KA_EXECUTION_PROVIDER = 'wsl'
    try {
      expect(loadConfig().executionProvider).toBe('wsl')
    } finally {
      if (prevProvider !== undefined) process.env.KA_EXECUTION_PROVIDER = prevProvider
      else delete process.env.KA_EXECUTION_PROVIDER
    }
  })
})
