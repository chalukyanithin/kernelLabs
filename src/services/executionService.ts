import type { ExecutionService } from '../types/execution'
import { BrowserExecutionService } from './browserExecutionService'
import { RemoteExecutionService } from './remoteExecutionService'

const apiUrl = import.meta.env.VITE_EXECUTION_API_URL as string | undefined
const devToken =
  (import.meta.env.VITE_EXECUTION_TOKEN as string | undefined) ?? 'kernelarena-local-dev-token'

/**
 * Active execution service instance.
 * Uses RemoteExecutionService when VITE_EXECUTION_API_URL is configured (local/hosted Linux),
 * otherwise falls back to BrowserExecutionService (in-browser LLVM Clang + WASI, zero backend).
 */
export const executionService: ExecutionService =
  apiUrl && apiUrl.trim().length > 0
    ? new RemoteExecutionService(apiUrl.trim(), devToken)
    : new BrowserExecutionService()
