import { createContext, useContext, useEffect, useState } from 'react'
import { loadCatalog } from '../services/media'

export const AppContext = createContext(null)
const StudioContext = createContext({ albums: [], channels: [], models: [] })

export function useTheme() {
  return useContext(AppContext)
}

export function useStudioLibrary() {
  return useContext(StudioContext)
}

function readCollection(key) {
  try {
    const stored = localStorage.getItem(key)
    if (!stored) return []
    const items = JSON.parse(stored)
    if (!Array.isArray(items)) return []
    const cleaned = items.filter((item) => {
      if (!item || typeof item !== 'object') return false
      if (/picsum\.photos|upload-placeholder/i.test(JSON.stringify(item))) return false
      if (/^(a[1-6]|c[1-4]|m[1-4])$/.test(String(item.id))) return false
      return true
    })
    if (cleaned.length !== items.length) localStorage.setItem(key, JSON.stringify(cleaned))
    return cleaned
  } catch (error) {
    console.error(`Could not read ${key} from browser storage.`, error)
    return []
  }
}

export function StudioLibraryProvider({ children }) {
  const [library, setLibrary] = useState(() => ({
    albums: readCollection('media-admin-albums'),
    channels: readCollection('media-admin-channels'),
    models: readCollection('media-admin-models'),
  }))

  useEffect(() => {
    const refresh = () => setLibrary({
      albums: readCollection('media-admin-albums'),
      channels: readCollection('media-admin-channels'),
      models: readCollection('media-admin-models'),
    })
    window.addEventListener('storage', refresh)
    window.addEventListener('studio-library-change', refresh)
    return () => {
      window.removeEventListener('storage', refresh)
      window.removeEventListener('studio-library-change', refresh)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    loadCatalog()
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
  }, [])

  return <StudioContext.Provider value={library}>{children}</StudioContext.Provider>
}
