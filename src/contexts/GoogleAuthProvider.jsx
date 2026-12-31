import { useCallback, useEffect, useMemo, useState } from 'react'
import { GoogleAuthContext } from './GoogleAuthContext'
import { loadGoogleConfig, verifyGoogleCredential } from '../services/media'

const AUTH_STORAGE_KEY = 'google-auth-session'
const LEGACY_AUTH_STORAGE_KEY = 'google-credential'
function removeStoredAuth() {
  window.localStorage.removeItem(AUTH_STORAGE_KEY)
  window.sessionStorage.removeItem(LEGACY_AUTH_STORAGE_KEY)
}

function readStoredAuth() {
  try {
    const stored = window.localStorage.getItem(AUTH_STORAGE_KEY)
    if (stored) return JSON.parse(stored)

    // Migrate a session from the previous per-tab storage format.
    const legacyCredential = window.sessionStorage.getItem(LEGACY_AUTH_STORAGE_KEY)
    if (!legacyCredential) return null
    // The Google credential itself is short-lived. The server supplies the
    // authoritative expiry after it verifies the credential, so this fallback
    // only exists to let the normal restore flow run once.
    const migrated = { credential: legacyCredential }
    window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(migrated))
    return migrated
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
        window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({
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
    const handleStorage = (event) => {
      if (event.key !== AUTH_STORAGE_KEY) return
      if (!event.newValue) {
        setSession(null)
        setAuthError('')
        return
      }

      let storedAuth
      try {
        storedAuth = JSON.parse(event.newValue)
      } catch {
        return
      }
      if (!storedAuth?.credential || (storedAuth.expiresAt && storedAuth.expiresAt <= Date.now())) {
        setSession(null)
        return
      }

      verifyGoogleCredential(storedAuth.credential)
        .then((user) => {
          const expiresAt = Number(user.expiresAt) || Number(storedAuth.expiresAt)
          if (!expiresAt || expiresAt <= Date.now()) {
            removeStoredAuth()
            setSession(null)
            return
          }
          window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({
            credential: storedAuth.credential,
            expiresAt,
          }))
          setSession({ credential: storedAuth.credential, user, expiresAt })
        })
        .catch((error) => {
          console.error('Could not sync the Google sign-in session.', error)
          if (error.status === 401 || error.status === 403) removeStoredAuth()
          setSession(null)
        })
    }

    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [])

  useEffect(() => {
    let active = true
    loadGoogleConfig()
      .then((config) => {
        if (active) setGoogleClientId(config.googleClientId)
      })
      .catch((error) => {
        console.error('Could not load Google sign-in configuration.', error)
        if (active) setConfigError(error.message)
      })
      .finally(() => {
        if (active) setIsConfigLoading(false)
      })
    return () => { active = false }
  }, [])

  const signIn = useCallback(async (credential) => {
    setAuthError('')
    try {
      const user = await verifyGoogleCredential(credential)
      const expiresAt = Number(user.expiresAt)
      if (!expiresAt || expiresAt <= Date.now()) {
        throw new Error('Google returned an expired sign-in. Please try again.')
      }
      window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ credential, expiresAt }))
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
    window.google?.accounts?.id?.disableAutoSelect()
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
  }), [googleClientId, configError, isConfigLoading, isAuthLoading, session, authError, clearAuthError, signIn, signOut])

  return <GoogleAuthContext.Provider value={value}>{children}</GoogleAuthContext.Provider>
}
