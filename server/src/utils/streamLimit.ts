export class BoundedOutputBuffer {
  private readonly chunks: Buffer[] = []
  private totalBytes = 0
  private truncated = false
  private readonly maxBytes: number

  constructor(maxBytes: number) {
    this.maxBytes = maxBytes
  }

  append(chunk: Buffer | string): void {
    const buf = typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : chunk
    if (this.totalBytes >= this.maxBytes) {
      this.truncated = true
      return
    }
    const remaining = this.maxBytes - this.totalBytes
    if (buf.length > remaining) {
      this.chunks.push(buf.subarray(0, remaining))
      this.totalBytes += remaining
      this.truncated = true
    } else {
      this.chunks.push(buf)
      this.totalBytes += buf.length
    }
  }

  toString(): string {
    return Buffer.concat(this.chunks).toString('utf8')
  }

  isTruncated(): boolean {
    return this.truncated
  }

  byteLength(): number {
    return this.totalBytes
  }
}
