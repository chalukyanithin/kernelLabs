import { randomUUID } from 'node:crypto'
import type { SourceFileInput, ValidationCheckResult } from '../types/contracts.js'

export interface MemorySubmission {
  id: string
  userId: string
  problemSlug: string
  status: string
  validationPassed: boolean
  checkResults: ValidationCheckResult[]
  durationMs: number | null
  createdAt: Date
}

class InMemoryFallbackStore {
  private readonly solvedByUser = new Map<string, Set<string>>()
  private readonly draftsByUser = new Map<string, Map<string, SourceFileInput[]>>()
  private readonly submissionsByUser = new Map<string, MemorySubmission[]>()

  getProgress(userId: string) {
    const solvedSlugs = Array.from(this.solvedByUser.get(userId) ?? [])
    const drafts: Record<string, SourceFileInput[]> = {}
    const userDrafts = this.draftsByUser.get(userId)
    if (userDrafts) {
      for (const [slug, files] of userDrafts.entries()) {
        drafts[slug] = files
      }
    }
    return { solvedSlugs, drafts }
  }

  saveDraft(userId: string, problemSlug: string, files: SourceFileInput[]) {
    let userDrafts = this.draftsByUser.get(userId)
    if (!userDrafts) {
      userDrafts = new Map()
      this.draftsByUser.set(userId, userDrafts)
    }
    userDrafts.set(problemSlug, files)
  }

  recordSubmission(input: {
    userId: string
    problemSlug: string
    status: string
    validationPassed: boolean
    checkResults: ValidationCheckResult[]
    files: SourceFileInput[]
    durationMs: number | null
  }) {
    const list = this.submissionsByUser.get(input.userId) ?? []
    list.unshift({
      id: randomUUID(),
      userId: input.userId,
      problemSlug: input.problemSlug,
      status: input.status,
      validationPassed: input.validationPassed,
      checkResults: input.checkResults,
      durationMs: input.durationMs,
      createdAt: new Date(),
    })
    if (list.length > 100) list.length = 100
    this.submissionsByUser.set(input.userId, list)

    this.saveDraft(input.userId, input.problemSlug, input.files)
    if (input.validationPassed) {
      let solved = this.solvedByUser.get(input.userId)
      if (!solved) {
        solved = new Set()
        this.solvedByUser.set(input.userId, solved)
      }
      solved.add(input.problemSlug)
    }
  }

  getSubmissions(userId: string, problemSlug?: string) {
    const list = this.submissionsByUser.get(userId) ?? []
    return problemSlug ? list.filter((s) => s.problemSlug === problemSlug).slice(0, 20) : list.slice(0, 50)
  }
}

export const memoryFallbackStore = new InMemoryFallbackStore()
