import { useCallback, useEffect, useState } from 'react'
import { fetchRemoteProgress } from '../services/authService'
import { loadProblemStatusMap, saveProblemStatusMap } from '../services/storageService'
import type { ProblemStatus } from '../types/problem'

export function useProblemProgress() {
  const [statusMap, setStatusMap] = useState<Record<string, ProblemStatus>>(() =>
    loadProblemStatusMap(),
  )

  useEffect(() => {
    let active = true
    void fetchRemoteProgress().then((remote) => {
      if (!active || !remote || remote.solvedSlugs.length === 0) return
      setStatusMap((prev) => {
        let changed = false
        const next = { ...prev }
        for (const slug of remote.solvedSlugs) {
          if (next[slug] !== 'completed') {
            next[slug] = 'completed'
            changed = true
          }
        }
        if (changed) saveProblemStatusMap(next)
        return changed ? next : prev
      })
    })
    return () => {
      active = false
    }
  }, [])

  const getStatus = useCallback(
    (slug: string): ProblemStatus => statusMap[slug] ?? 'unattempted',
    [statusMap],
  )

  const setStatus = useCallback((slug: string, status: ProblemStatus) => {
    setStatusMap((prev) => {
      if (prev[slug] === status) return prev
      const next = { ...prev, [slug]: status }
      saveProblemStatusMap(next)
      return next
    })
  }, [])

  return { statusMap, getStatus, setStatus }
}
