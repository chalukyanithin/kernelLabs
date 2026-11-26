import { randomBytes } from 'node:crypto'

export function generateSecureId(bytes = 24): string {
  return randomBytes(bytes).toString('hex')
}
