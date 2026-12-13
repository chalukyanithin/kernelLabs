import { useCallback, useEffect, useState } from 'react'
import {
  type AuthUser,
  fetchAuthState,
  getGoogleLoginUrl,
  logoutSession,
} from '../services/authService'

export function useAuth() {
  const [configured, setConfigured] = useState(false)
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    void fetchAuthState().then((state) => {
      if (!active) return
      setConfigured(state.configured)
      setUser(state.user)
      setLoading(false)
    })
    return () => {
      active = false
    }
  }, [])

  const signOut = useCallback(async () => {
    await logoutSession()
    setUser(null)
  }, [])

  return {
    configured,
    authenticated: Boolean(user),
    user,
    loading,
    signInUrl: getGoogleLoginUrl(),
    signOut,
  }
}
