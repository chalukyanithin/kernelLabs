import { describe, expect, it } from 'vitest'
import {
  PathValidationError,
  validateRelativeSourcePath,
  validateSourceFiles,
} from '../src/utils/pathSecurity.js'

describe('pathSecurity', () => {
  it('accepts valid relative C and Makefile paths', () => {
    expect(validateRelativeSourcePath('main.c')).toBe('main.c')
    expect(validateRelativeSourcePath('src/helper.h')).toBe('src/helper.h')
    expect(validateRelativeSourcePath('Makefile')).toBe('Makefile')
  })

  it('rejects absolute paths, traversal, null bytes, and unsupported extensions', () => {
    expect(() => validateRelativeSourcePath('/etc/passwd')).toThrow(PathValidationError)
    expect(() => validateRelativeSourcePath('C:\\Windows\\win.ini')).toThrow(PathValidationError)
    expect(() => validateRelativeSourcePath('../secret.c')).toThrow(PathValidationError)
    expect(() => validateRelativeSourcePath('dir/../../escape.c')).toThrow(PathValidationError)
    expect(() => validateRelativeSourcePath('main.c\0.txt')).toThrow(PathValidationError)
    expect(() => validateRelativeSourcePath('.bashrc')).toThrow(PathValidationError)
    expect(() => validateRelativeSourcePath('exploit.sh')).toThrow(PathValidationError)
  })

  it('rejects files exceeding the 64 KB limit', () => {
    const oversized = 'a'.repeat(65 * 1024)
    expect(() =>
      validateSourceFiles([{ path: 'main.c', content: oversized }], 64 * 1024),
    ).toThrow(PathValidationError)
  })
})
