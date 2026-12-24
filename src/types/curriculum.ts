export type LessonSectionId =
  | 'learn'
  | 'visualize'
  | 'explore'
  | 'practice'
  | 'debug'
  | 'interview'

export interface RoadmapPhase {
  phase: number
  window: string
  title: string
  status: 'active' | 'upcoming'
  focus: string
}

export interface SyllabusSubsection {
  title: string
  topics: string[]
}

export interface LessonSummary {
  slug: string
  number: number
  title: string
  subtitle: string
  estimatedMinutes: number
  status: 'available' | 'planned'
}

export interface SyllabusModule {
  id: string
  number: number
  slug: string
  title: string
  priority: 'Highest priority' | 'Core specialization' | 'Parallel track' | 'Career & execution'
  summary: string
  topics: string[]
  subsections?: SyllabusSubsection[]
  projects: string[]
  lessons: LessonSummary[]
}

export interface LessonInterviewQuestion {
  id: string
  level: 'Foundational' | 'Systems' | 'Kernel / Debug'
  question: string
  answer: string
}

export interface LessonDebugScenario {
  id: string
  title: string
  symptom: string
  buggyCode: string
  rootCause: string
  fix: string
}

export interface LessonContent {
  slug: string
  moduleSlug: string
  number: number
  title: string
  subtitle: string
  estimatedMinutes: number
  learn: {
    motivation: string
    sections: Array<{
      heading: string
      body: string[]
      code?: string
    }>
    takeaways: string[]
  }
  visualize: {
    title: string
    description: string
    componentId: 'memory-playground'
  }
  explore: {
    summary: string
    references: Array<{
      title: string
      sourcePath: string
      explanation: string
      snippet: string
    }>
  }
  practice: {
    experiments: Array<{
      title: string
      objective: string
      code: string
      expectedObservation: string
    }>
    relatedProblemSlugs: string[]
  }
  debug: {
    scenarios: LessonDebugScenario[]
  }
  interview: {
    questions: LessonInterviewQuestion[]
    masteryChecklist: string[]
  }
}
