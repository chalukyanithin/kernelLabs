import { useCallback, useState } from 'react'
import {
  loadWorkspacePreferences,
  saveWorkspacePreferences,
} from '../services/storageService'
import type { WorkspacePreferences } from '../types/workspace'

export function useWorkspacePreferences() {
  const [preferences, setPreferences] = useState<WorkspacePreferences>(() =>
    loadWorkspacePreferences(),
  )

  const updatePreferences = useCallback(
    (updater: Partial<WorkspacePreferences> | ((prev: WorkspacePreferences) => WorkspacePreferences)) => {
      setPreferences((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater }
        saveWorkspacePreferences(next)
        return next
      })
    },
    [],
  )

  return { preferences, updatePreferences }
}
