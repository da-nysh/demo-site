import { useCallback, useEffect, useMemo, useState } from 'react'
import { GoogleAuthContext } from './GoogleAuthContext'
import { loadGoogleConfig, verifyGoogleCredential } from '../services/media'

export function GoogleAuthProvider({ children }) {
  const [googleClientId, setGoogleClientId] = useState('')
  const [configError, setConfigError] = useState('')
  const [isConfigLoading, setIsConfigLoading] = useState(true)
  const [session, setSession] = useState(null)
  const [authError, setAuthError] = useState('')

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
    token: session?.credential || '',
    user: session?.user || null,
    isAdmin: Boolean(session?.user.isAdmin),
    authError,
    clearAuthError,
    signIn,
    signOut,
  }), [googleClientId, configError, isConfigLoading, session, authError, clearAuthError, signIn, signOut])

  return <GoogleAuthContext.Provider value={value}>{children}</GoogleAuthContext.Provider>
}
