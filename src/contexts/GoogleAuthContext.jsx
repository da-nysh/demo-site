import { createContext, useContext } from 'react'

export const GoogleAuthContext = createContext(null)

export function useGoogleAuth() {
  const auth = useContext(GoogleAuthContext)
  if (!auth) throw new Error('useGoogleAuth must be used inside GoogleAuthProvider.')
  return auth
}
