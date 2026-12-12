import type { ProblemStatus } from '../types/problem'
import type { ThemeMode, WorkspacePreferences } from '../types/workspace'

const KEYS = {
  theme: 'kernelarena:theme',
  workspacePrefs: 'kernelarena:workspace-prefs',
  problemFilesPrefix: 'kernelarena:files:',
  problemStatusMap: 'kernelarena:problem-status',
} as const

export const DEFAULT_WORKSPACE_PREFERENCES: WorkspacePreferences = {
  leftPaneRatio: 0.44,
  bottomPaneRatio: 0.36,
  bottomCollapsed: false,
  isFullscreen: false,
  showFileExplorer: true,
  activeLeftTab: 'description',
  activeBottomTab: 'terminal',
}

function safeGetItem(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function safeSetItem(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Ignore storage quota or private browsing failures
  }
}

function safeRemoveItem(key: string): void {
  try {
    window.localStorage.removeItem(key)
  } catch {
    // Ignore
  }
}

export function loadTheme(): ThemeMode {
  const stored = safeGetItem(KEYS.theme)
  return stored === 'light' ? 'light' : 'dark'
}

export function saveTheme(theme: ThemeMode): void {
  safeSetItem(KEYS.theme, theme)
}

export function loadWorkspacePreferences(): WorkspacePreferences {
  const raw = safeGetItem(KEYS.workspacePrefs)
  if (!raw) return DEFAULT_WORKSPACE_PREFERENCES
  try {
    const parsed = JSON.parse(raw) as Partial<WorkspacePreferences>
    return {
      ...DEFAULT_WORKSPACE_PREFERENCES,
      ...parsed,
    }
  } catch {
    return DEFAULT_WORKSPACE_PREFERENCES
  }
}

export function saveWorkspacePreferences(prefs: WorkspacePreferences): void {
  safeSetItem(KEYS.workspacePrefs, JSON.stringify(prefs))
}

export function loadProblemFiles(slug: string): Record<string, string> | null {
  const raw = safeGetItem(`${KEYS.problemFilesPrefix}${slug}`)
  if (!raw) return null
  try {
    return JSON.parse(raw) as Record<string, string>
  } catch {
    return null
  }
}

export function saveProblemFiles(slug: string, files: Record<string, string>): void {
  safeSetItem(`${KEYS.problemFilesPrefix}${slug}`, JSON.stringify(files))
}

export function clearProblemFiles(slug: string): void {
  safeRemoveItem(`${KEYS.problemFilesPrefix}${slug}`)
}

export function loadProblemStatusMap(): Record<string, ProblemStatus> {
  const raw = safeGetItem(KEYS.problemStatusMap)
  if (!raw) return {}
  try {
    return JSON.parse(raw) as Record<string, ProblemStatus>
  } catch {
    return {}
  }
}

export function saveProblemStatusMap(map: Record<string, ProblemStatus>): void {
  safeSetItem(KEYS.problemStatusMap, JSON.stringify(map))
}
