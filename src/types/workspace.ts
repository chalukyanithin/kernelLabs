export type ThemeMode = 'dark' | 'light'

export type LeftPanelTab = 'description' | 'hints' | 'solution' | 'submissions'
export type BottomPanelTab = 'terminal' | 'output' | 'test-cases' | 'visualization'

export interface WorkspacePreferences {
  leftPaneRatio: number
  bottomPaneRatio: number
  bottomCollapsed: boolean
  isFullscreen: boolean
  showFileExplorer: boolean
  activeLeftTab: LeftPanelTab
  activeBottomTab: BottomPanelTab
}

export interface ProblemFilterState {
  search: string
  category: string
  difficulty: string
  challengeType: string
  availability: 'all' | 'available' | 'preview'
  status: string
  sortBy: 'id' | 'title' | 'difficulty' | 'category'
  sortOrder: 'asc' | 'desc'
}
