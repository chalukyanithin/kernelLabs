import type { LessonContent } from '../../types/curriculum'
import { C_PROCESS_MEMORY_LESSON } from './cProcessMemory'

export const LESSONS_BY_SLUG: Record<string, LessonContent> = {
  [C_PROCESS_MEMORY_LESSON.slug]: C_PROCESS_MEMORY_LESSON,
}

export function getLessonBySlug(slug: string): LessonContent | undefined {
  return LESSONS_BY_SLUG[slug]
}
