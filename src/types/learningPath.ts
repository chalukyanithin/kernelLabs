export interface LearningModule {
  id: string
  title: string
  summary: string
  topics: string[]
  problemSlugs: string[]
}

export interface LearningPath {
  id: string
  slug: string
  title: string
  level: 'Foundational' | 'Intermediate' | 'Advanced'
  description: string
  prerequisites: string[]
  estimatedHours: number
  modules: LearningModule[]
}
