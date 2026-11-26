import { useCallback, useState } from 'react'
import { loadProblemStatusMap, saveProblemStatusMap } from '../services/storageService'
import type { ProblemStatus } from '../types/problem'

export function useProblemProgress() {
  const [statusMap, setStatusMap] = useState<Record<string, ProblemStatus>>(() =>
    loadProblemStatusMap(),
  )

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
