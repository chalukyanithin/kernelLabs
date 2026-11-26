import type { ExecutionService } from '../types/execution'
import { UnavailableExecutionService } from './unavailableExecutionService'

/**
 * Active execution service instance.
 * Iteration 1 uses an explicit unavailable adapter; future iterations will swap
 * this with a WebSocket/HTTP client backed by isolated Linux microVMs/containers.
 */
export const executionService: ExecutionService = new UnavailableExecutionService()
