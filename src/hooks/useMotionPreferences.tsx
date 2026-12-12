import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

const MOTION_STORAGE_KEY = 'kernellabs:animations-enabled'

interface MotionPreferencesValue {
  animationsEnabled: boolean
  prefersReducedMotion: boolean
  shouldAnimate: boolean
  setAnimationsEnabled: (enabled: boolean) => void
  toggleAnimations: () => void
}

const MotionPreferencesContext = createContext<MotionPreferencesValue | null>(null)

function readStoredAnimationPref(): boolean {
  try {
    const raw = window.localStorage.getItem(MOTION_STORAGE_KEY)
    if (raw === 'false') return false
    return true
  } catch {
    return true
  }
}

export function MotionPreferencesProvider({ children }: { children: ReactNode }) {
  const [animationsEnabled, setAnimationsEnabledState] = useState<boolean>(() =>
    readStoredAnimationPref(),
  )
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  })

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const setAnimationsEnabled = (enabled: boolean) => {
    setAnimationsEnabledState(enabled)
    try {
      window.localStorage.setItem(MOTION_STORAGE_KEY, String(enabled))
    } catch {
      // Ignore storage failures
    }
  }

  const toggleAnimations = () => setAnimationsEnabled(!animationsEnabled)

  const shouldAnimate = animationsEnabled && !prefersReducedMotion

  return (
    <MotionPreferencesContext.Provider
      value={{
        animationsEnabled,
        prefersReducedMotion,
        shouldAnimate,
        setAnimationsEnabled,
        toggleAnimations,
      }}
    >
      {children}
    </MotionPreferencesContext.Provider>
  )
}

export function useMotionPreferences(): MotionPreferencesValue {
  const ctx = useContext(MotionPreferencesContext)
  if (!ctx) {
    return {
      animationsEnabled: true,
      prefersReducedMotion: false,
      shouldAnimate: true,
      setAnimationsEnabled: () => {},
      toggleAnimations: () => {},
    }
  }
  return ctx
}
