import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { GoogleAuthContext } from './GoogleAuthContext'
import { loadGoogleConfig, verifyGoogleCredential } from '../services/media'

const AUTH_STORAGE_KEY = 'google-auth-session'
const LEGACY_AUTH_STORAGE_KEY = 'google-credential'
function removeStoredAuth() {
  try {
    window.localStorage.removeItem(AUTH_STORAGE_KEY)
  } catch {
    // Storage can be unavailable in privacy-restricted browser contexts.
  }
  try {
    window.sessionStorage.removeItem(AUTH_STORAGE_KEY)
    window.sessionStorage.removeItem(LEGACY_AUTH_STORAGE_KEY)
  } catch {
    // React state is still cleared below, even when storage access fails.
  }
}

function readStoredAuth() {
  try {
    // Auth is intentionally per-tab: sessionStorage survives reloads in this
    // tab but is not shared with another tab or window.
    const stored = window.sessionStorage.getItem(AUTH_STORAGE_KEY)
    if (stored) return JSON.parse(stored)

    const legacyCredential = window.sessionStorage.getItem(LEGACY_AUTH_STORAGE_KEY)
    if (!legacyCredential) return null
    return { credential: legacyCredential }
  } catch {
    removeStoredAuth()
    return null
  }
}

export function GoogleAuthProvider({ children }) {
  const [googleClientId, setGoogleClientId] = useState('')
  const [configError, setConfigError] = useState('')
  const [isConfigLoading, setIsConfigLoading] = useState(true)
  const [session, setSession] = useState(null)
  const [isAuthLoading, setIsAuthLoading] = useState(
    () => Boolean(readStoredAuth()),
  )
  const [authError, setAuthError] = useState('')
  const configRequestRef = useRef(0)

  const loadConfig = useCallback(async (activeRef) => {
    const requestId = configRequestRef.current + 1
    configRequestRef.current = requestId
    setConfigError('')
    setIsConfigLoading(true)
    try {
      const config = await loadGoogleConfig()
      if (activeRef.current && configRequestRef.current === requestId) setGoogleClientId(config.googleClientId)
    } catch (error) {
      console.error('Could not load Google sign-in configuration.', error)
      if (activeRef.current && configRequestRef.current === requestId) {
        setConfigError('Google sign-in is temporarily unavailable. Please retry.')
      }
    } finally {
      if (activeRef.current && configRequestRef.current === requestId) setIsConfigLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    const storedAuth = readStoredAuth()
    if (!storedAuth?.credential || (storedAuth.expiresAt && storedAuth.expiresAt <= Date.now())) {
      removeStoredAuth()
      setIsAuthLoading(false)
      return undefined
    }

    verifyGoogleCredential(storedAuth.credential)
      .then((user) => {
        if (!active) return
        const expiresAt = Number(user.expiresAt) || Number(storedAuth.expiresAt)
        if (!expiresAt || expiresAt <= Date.now()) {
          removeStoredAuth()
          setAuthError('Your Google sign-in has expired. Please sign in again.')
          return
        }
        window.sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({
          credential: storedAuth.credential,
          expiresAt,
        }))
        setSession({ credential: storedAuth.credential, user, expiresAt })
      })
      .catch((error) => {
        console.error('Could not restore the Google sign-in session.', error)
        if (!active) return
        if (error.status === 401 || error.status === 403) removeStoredAuth()
        setAuthError(error.message)
      })
      .finally(() => {
        if (active) setIsAuthLoading(false)
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    const activeRef = { current: true }
    loadConfig(activeRef)
    return () => { activeRef.current = false }
  }, [loadConfig])

  const retryConfig = useCallback(() => {
    const activeRef = { current: true }
    loadConfig(activeRef)
  }, [loadConfig])

  const signIn = useCallback(async (credential) => {
    setAuthError('')
    try {
      const user = await verifyGoogleCredential(credential)
      const expiresAt = Number(user.expiresAt)
      if (!expiresAt || expiresAt <= Date.now()) {
        throw new Error('Google returned an expired sign-in. Please try again.')
      }
      window.sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ credential, expiresAt }))
      window.sessionStorage.removeItem(LEGACY_AUTH_STORAGE_KEY)
      setSession({ credential, user, expiresAt })
      return user
    } catch (error) {
      console.error('Google sign-in was rejected.', error)
      setAuthError(error.message)
      throw error
    }
  }, [])

  const clearAuthError = useCallback(() => setAuthError(''), [])

  const signOut = useCallback(() => {
    try {
      const googleId = window.google?.accounts?.id
      googleId?.disableAutoSelect?.()
      googleId?.cancel?.()
    } catch (error) {
      console.warn('Could not reset the Google sign-in widget during sign out.', error)
    }
    removeStoredAuth()
    setSession(null)
    setAuthError('')
  }, [])

  useEffect(() => {
    if (!session?.expiresAt) return undefined
    const delay = Math.max(0, session.expiresAt - Date.now())
    const timer = window.setTimeout(signOut, delay)
    return () => window.clearTimeout(timer)
  }, [session, signOut])

  const value = useMemo(() => ({
    googleClientId,
    configError,
    isConfigLoading,
    isAuthLoading,
    token: session?.credential || '',
    user: session?.user || null,
    isAdmin: Boolean(session?.user.isAdmin),
    authError,
    clearAuthError,
    signIn,
    signOut,
    retryConfig,
  }), [googleClientId, configError, isConfigLoading, isAuthLoading, session, authError, clearAuthError, signIn, signOut, retryConfig])

  return <GoogleAuthContext.Provider value={value}>{children}</GoogleAuthContext.Provider>
}
