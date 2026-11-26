import path from 'node:path'
import type { SourceFileInput } from '../types/contracts.js'

const ALLOWED_FILENAMES = new Set(['Makefile', 'makefile'])
const ALLOWED_EXTENSIONS = new Set(['.c', '.h', '.txt', '.ini'])

export class PathValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'PathValidationError'
  }
}

export function validateRelativeSourcePath(rawPath: string): string {
  if (typeof rawPath !== 'string' || rawPath.length === 0 || rawPath.length > 128) {
    throw new PathValidationError('Invalid file path length.')
  }

  if (rawPath.includes('\0') || rawPath.includes('\\')) {
    throw new PathValidationError(`Disallowed characters in path: ${rawPath}`)
  }

  if (path.posix.isAbsolute(rawPath) || /^[a-zA-Z]:/.test(rawPath)) {
    throw new PathValidationError(`Absolute paths are not allowed: ${rawPath}`)
  }

  const normalized = path.posix.normalize(rawPath)
  if (
    normalized === '.' ||
    normalized === '..' ||
    normalized.startsWith('../') ||
    normalized.includes('/../') ||
    normalized.startsWith('/')
  ) {
    throw new PathValidationError(`Path traversal is not allowed: ${rawPath}`)
  }

  const base = path.posix.basename(normalized)
  if (base.startsWith('.')) {
    throw new PathValidationError(`Hidden files are not allowed: ${rawPath}`)
  }

  const ext = path.posix.extname(base)
  if (!ALLOWED_FILENAMES.has(base) && !ALLOWED_EXTENSIONS.has(ext)) {
    throw new PathValidationError(`Unsupported file type: ${rawPath}`)
  }

  return normalized
}

export function validateSourceFiles(
  files: SourceFileInput[],
  maxFileSizeBytes: number,
): SourceFileInput[] {
  if (!Array.isArray(files) || files.length === 0 || files.length > 16) {
    throw new PathValidationError('Request must contain between 1 and 16 source files.')
  }

  const seen = new Set<string>()
  const validated: SourceFileInput[] = []

  for (const file of files) {
    if (!file || typeof file.content !== 'string') {
      throw new PathValidationError('Each file must include string content.')
    }

    const cleanPath = validateRelativeSourcePath(file.path)
    if (seen.has(cleanPath)) {
      throw new PathValidationError(`Duplicate file path: ${cleanPath}`)
    }
    seen.add(cleanPath)

    const byteLength = Buffer.byteLength(file.content, 'utf8')
    if (byteLength > maxFileSizeBytes) {
      throw new PathValidationError(
        `File ${cleanPath} exceeds maximum size of ${maxFileSizeBytes} bytes.`,
      )
    }

    validated.push({ path: cleanPath, content: file.content })
  }

  return validated
}
