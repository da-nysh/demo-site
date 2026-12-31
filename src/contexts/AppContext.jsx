import { createContext, useContext, useEffect, useState } from 'react'
import { useGoogleAuth } from './GoogleAuthContext'
import { loadCatalog } from '../services/media'

export const AppContext = createContext(null)
const StudioContext = createContext({ albums: [], channels: [], models: [], isLoading: true, loadError: '', retry: () => {} })

export function useTheme() {
  return useContext(AppContext)
}

export function useStudioLibrary() {
  return useContext(StudioContext)
}

export function StudioLibraryProvider({ children }) {
  const [library, setLibrary] = useState({ albums: [], channels: [], models: [] })
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const { token } = useGoogleAuth()

  useEffect(() => {
    let cancelled = false
    setIsLoading(true)
    setLoadError('')
    loadCatalog(token)
      .then((catalog) => {
        if (!cancelled) {
          setLibrary({
            albums: Array.isArray(catalog.albums) ? catalog.albums : [],
            channels: Array.isArray(catalog.channels) ? catalog.channels : [],
            models: Array.isArray(catalog.models) ? catalog.models : [],
          })
        }
      })
      .catch((error) => {
        console.error('Could not load the public R2 catalog.', error)
        if (!cancelled) setLoadError('The gallery could not load. Check your connection and try again.')
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })
    return () => { cancelled = true }
  }, [token, reloadKey])

  const retry = () => setReloadKey((key) => key + 1)
  return <StudioContext.Provider value={{ ...library, isLoading, loadError, retry }}>{children}</StudioContext.Provider>
}
