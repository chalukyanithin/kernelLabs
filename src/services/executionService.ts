import type { ExecutionService } from '../types/execution'
import { RemoteExecutionService } from './remoteExecutionService'
import { UnavailableExecutionService } from './unavailableExecutionService'

const apiUrl = import.meta.env.VITE_EXECUTION_API_URL as string | undefined
const devToken =
  (import.meta.env.VITE_EXECUTION_TOKEN as string | undefined) ?? 'kernelarena-local-dev-token'

/**
 * Active execution service instance.
 * Uses RemoteExecutionService when VITE_EXECUTION_API_URL is configured (local dev),
 * otherwise falls back to UnavailableExecutionService (e.g., public static preview).
 */
export const executionService: ExecutionService =
  apiUrl && apiUrl.trim().length > 0
    ? new RemoteExecutionService(apiUrl.trim(), devToken)
    : new UnavailableExecutionService()
