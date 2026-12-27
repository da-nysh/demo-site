import { createContext, useContext, useEffect, useState } from 'react'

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
      if (/picsum\.photos|placeholder/i.test(JSON.stringify(item))) return false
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
    if (!library.albums.length || !window.indexedDB) return undefined
    let cancelled = false
    const urls = new Map()

    function openDatabase() {
      return new Promise((resolve, reject) => {
        const request = window.indexedDB.open('site-studio-uploads', 1)
        request.onupgradeneeded = () => {
          if (!request.result.objectStoreNames.contains('assets')) {
            request.result.createObjectStore('assets')
          }
        }
        request.onerror = () => reject(request.error)
        request.onsuccess = () => resolve(request.result)
      })
    }

    Promise.all(library.albums.map(async (album) => {
      const ids = album.imageAssetIds?.length ? album.imageAssetIds : (album.imageAssetId ? [album.imageAssetId] : [])
      if (!ids.length) return [album.id, []]
      const db = await openDatabase()
      const blobs = await Promise.all(ids.map((id) => new Promise((resolve, reject) => {
        const request = db.transaction('assets', 'readonly').objectStore('assets').get(id)
        request.onsuccess = () => resolve([id, request.result || null])
        request.onerror = () => reject(request.error)
      })))
      db.close()
      return [album.id, blobs]
    })).then((results) => {
      if (cancelled) return
      let changed = false
      const albums = library.albums.map((album) => {
        const [, assets = []] = results.find(([id]) => id === album.id) || []
        if (!assets.length) return album
        const images = assets.filter(([, blob]) => blob).map(([id, blob]) => {
          const url = URL.createObjectURL(blob)
          urls.set(id, url)
          return { id, thumb: url, url }
        })
        if (images.length && (!album.cover || !album.images?.length)) {
          changed = true
          return { ...album, cover: images[0].url, images }
        }
        return album
      })
      if (changed) setLibrary((current) => ({ ...current, albums }))
    }).catch((error) => console.error('Could not load Studio images.', error))

    return () => {
      cancelled = true
      urls.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [library.albums])

  return <StudioContext.Provider value={library}>{children}</StudioContext.Provider>
}
