import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { GoogleAuthContext } from './GoogleAuthContext'
import { endGoogleSession, loadGoogleConfig, restoreGoogleSession, verifyGoogleCredential } from '../services/media'

export function GoogleAuthProvider({ children }) {
  const [googleClientId, setGoogleClientId] = useState('')
  const [configError, setConfigError] = useState('')
  const [isConfigLoading, setIsConfigLoading] = useState(true)
  const [session, setSession] = useState(null)
  const [isAuthLoading, setIsAuthLoading] = useState(true)
  const [authError, setAuthError] = useState('')
  const configRequestRef = useRef(0)

  const loadConfig = useCallback(async (active) => {
    const id = ++configRequestRef.current
    setConfigError('')
    setIsConfigLoading(true)
    try {
      const config = await loadGoogleConfig()
      if (active.current && id === configRequestRef.current) setGoogleClientId(config.googleClientId)
    } catch (error) {
      console.error('Could not load Google sign-in configuration.', error)
      if (active.current && id === configRequestRef.current) setConfigError('Google sign-in is temporarily unavailable. Please retry.')
    } finally {
      if (active.current && id === configRequestRef.current) setIsConfigLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    restoreGoogleSession()
      .then((user) => { if (active) setSession({ user }) })
      .catch((error) => {
        if (active && error.status !== 401 && error.status !== 403) {
          setAuthError('Could not reach the sign-in service. Retry when your connection is back.')
        }
      })
      .finally(() => { if (active) setIsAuthLoading(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!session) return undefined
    const refresh = () => restoreGoogleSession()
      .then((user) => setSession({ user }))
      .catch((error) => {
        if (error.status === 401 || error.status === 403) {
          setSession(null)
          setAuthError('Your sign-in session expired. Please sign in again.')
        } else {
          console.warn('Could not refresh the sign-in session; it will retry later.', error)
        }
      })
    const timer = window.setInterval(refresh, 12 * 60 * 60 * 1000)
    return () => window.clearInterval(timer)
  }, [session])

  useEffect(() => {
    const active = { current: true }
    loadConfig(active)
    return () => { active.current = false }
  }, [loadConfig])

  const retryConfig = useCallback(() => loadConfig({ current: true }), [loadConfig])
  const retrySession = useCallback(async () => {
    setAuthError('')
    setIsAuthLoading(true)
    try {
      const user = await restoreGoogleSession()
      setSession({ user })
    } catch (error) {
      if (error.status === 401 || error.status === 403) {
        setSession(null)
      } else {
        setAuthError('Could not reach the sign-in service. Retry when your connection is back.')
      }
    } finally {
      setIsAuthLoading(false)
    }
  }, [])
  const signIn = useCallback(async (credential) => {
    setAuthError('')
    try {
      const user = await verifyGoogleCredential(credential)
      setSession({ user })
      return user
    } catch (error) {
      setAuthError(error.message)
      throw error
    }
  }, [])
  const clearAuthError = useCallback(() => setAuthError(''), [])
  const signOut = useCallback(async () => {
    try {
      window.google?.accounts?.id?.disableAutoSelect?.()
      window.google?.accounts?.id?.cancel?.()
      await endGoogleSession()
    } catch (error) {
      console.error('Could not finish sign out with the session service.', error)
    } finally {
      setSession(null)
      setAuthError('')
    }
  }, [])

  const value = useMemo(() => ({
    googleClientId, configError, isConfigLoading, isAuthLoading,
    token: '', user: session?.user || null, isAdmin: Boolean(session?.user?.isAdmin),
    authError, clearAuthError, signIn, signOut, retryConfig, retrySession,
  }), [googleClientId, configError, isConfigLoading, isAuthLoading, session, authError, clearAuthError, signIn, signOut, retryConfig, retrySession])
  return <GoogleAuthContext.Provider value={value}>{children}</GoogleAuthContext.Provider>
}
