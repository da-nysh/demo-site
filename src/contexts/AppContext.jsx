import { createContext, useContext, useEffect, useState } from 'react'
import { useGoogleAuth } from './GoogleAuthContext'
import { loadCatalog } from '../services/media'

export const AppContext = createContext(null)
const StudioContext = createContext({ albums: [], channels: [], models: [] })

export function useTheme() {
  return useContext(AppContext)
}

export function useStudioLibrary() {
  return useContext(StudioContext)
}

export function StudioLibraryProvider({ children }) {
  const [library, setLibrary] = useState({ albums: [], channels: [], models: [] })
  const { token } = useGoogleAuth()

  useEffect(() => {
    let cancelled = false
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
      .catch((error) => console.error('Could not load the public R2 catalog.', error))
    return () => { cancelled = true }
  }, [token])

  return <StudioContext.Provider value={library}>{children}</StudioContext.Provider>
}
