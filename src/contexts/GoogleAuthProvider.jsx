import { useCallback, useEffect, useMemo, useState } from 'react'
import { GoogleAuthContext } from './GoogleAuthContext'
import { loadGoogleConfig, verifyGoogleCredential } from '../services/media'

export function GoogleAuthProvider({ children }) {
  const [googleClientId, setGoogleClientId] = useState('')
  const [configError, setConfigError] = useState('')
  const [isConfigLoading, setIsConfigLoading] = useState(true)
  const [session, setSession] = useState(null)
  const [isAuthLoading, setIsAuthLoading] = useState(
    () => Boolean(window.sessionStorage.getItem('google-credential')),
  )
  const [authError, setAuthError] = useState('')

  useEffect(() => {
    let active = true
    const credential = window.sessionStorage.getItem('google-credential')
    if (!credential) {
      return undefined
    }

    verifyGoogleCredential(credential)
      .then((user) => {
        if (!active) return
        if (user.expiresAt <= Date.now()) {
          window.sessionStorage.removeItem('google-credential')
          return
        }
        setSession({ credential, user })
      })
      .catch((error) => {
        console.error('Could not restore the Google sign-in session.', error)
        if (!active) return
        if (error.status === 401 || error.status === 403) {
          window.sessionStorage.removeItem('google-credential')
        }
        setAuthError(error.message)
      })
      .finally(() => {
        if (active) setIsAuthLoading(false)
      })
    return () => { active = false }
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
      window.sessionStorage.setItem('google-credential', credential)
      setSession({ credential, user })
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
    window.sessionStorage.removeItem('google-credential')
    setSession(null)
    setAuthError('')
  }, [])

  useEffect(() => {
    if (!session?.user.expiresAt) return undefined
    const delay = Math.max(0, session.user.expiresAt - Date.now())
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
