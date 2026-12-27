import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './Admin.css'

const seedAlbums = [
  { id: 'a1', name: 'Golden hour in the garden', cover: 'https://picsum.photos/seed/editorial01/720/500', photos: 42, status: 'Published', date: 'Today, 10:42 AM' },
  { id: 'a2', name: 'A quiet Sunday morning', cover: 'https://picsum.photos/seed/editorial02/720/500', photos: 28, status: 'Published', date: 'Yesterday' },
  { id: 'a3', name: 'Soft light, slow days', cover: 'https://picsum.photos/seed/editorial03/720/500', photos: 36, status: 'Draft', date: 'Oct 24, 2024' },
  { id: 'a4', name: 'The blue hour collection', cover: 'https://picsum.photos/seed/editorial04/720/500', photos: 19, status: 'Published', date: 'Oct 22, 2024' },
  { id: 'a5', name: 'Out of office', cover: 'https://picsum.photos/seed/editorial05/720/500', photos: 54, status: 'Published', date: 'Oct 19, 2024' },
  { id: 'a6', name: 'A little bit of summer', cover: 'https://picsum.photos/seed/editorial06/720/500', photos: 31, status: 'Draft', date: 'Oct 17, 2024' },
]
const fallbackCover = 'https://picsum.photos/seed/upload-placeholder/720/500'

const seedChannels = [
  { id: 'c1', name: 'The Sunday Edit', category: 'Lifestyle', image: 'https://picsum.photos/seed/channel01/120/120', status: 'Active', albums: 24 },
  { id: 'c2', name: 'Studio Sessions', category: 'Portraits', image: 'https://picsum.photos/seed/channel02/120/120', status: 'Active', albums: 18 },
  { id: 'c3', name: 'Somewhere Else', category: 'Travel', image: 'https://picsum.photos/seed/channel03/120/120', status: 'Active', albums: 12 },
  { id: 'c4', name: 'After Hours', category: 'Editorial', image: 'https://picsum.photos/seed/channel04/120/120', status: 'Paused', albums: 9 },
]

const seedModels = [
  { id: 'm1', name: 'Maya Chen', handle: '@mayachen', image: 'https://picsum.photos/seed/portrait01/120/120', status: 'Verified', albums: 16 },
  { id: 'm2', name: 'Ari Taylor', handle: '@aritaylor', image: 'https://picsum.photos/seed/portrait02/120/120', status: 'Verified', albums: 12 },
  { id: 'm3', name: 'Lena Brooks', handle: '@lenabrooks', image: 'https://picsum.photos/seed/portrait03/120/120', status: 'Pending', albums: 8 },
  { id: 'm4', name: 'Noah Rivers', handle: '@noahrivers', image: 'https://picsum.photos/seed/portrait04/120/120', status: 'Verified', albums: 21 },
]

const storageKeys = {
  albums: 'media-admin-albums',
  channels: 'media-admin-channels',
  models: 'media-admin-models',
}

const serializeAlbums = (items) => JSON.stringify(items.map((album) => album.cover?.startsWith('blob:') ? { ...album, cover: '' } : album))

function openAssetDatabase() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error('IndexedDB is not available in this browser.'))
      return
    }
    const request = window.indexedDB.open('site-studio-uploads', 1)
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains('assets')) request.result.createObjectStore('assets')
    }
    request.onerror = () => reject(request.error || new Error('Could not open image storage.'))
    request.onsuccess = () => resolve(request.result)
  })
}

async function storeAsset(file) {
  const db = await openAssetDatabase()
  const id = `upload-${Date.now()}-${Math.random().toString(36).slice(2)}`
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('assets', 'readwrite')
    transaction.objectStore('assets').put(file, id)
    transaction.oncomplete = () => { db.close(); resolve(id) }
    transaction.onerror = () => { db.close(); reject(transaction.error || new Error('Could not save an image.')) }
    transaction.onabort = () => { db.close(); reject(transaction.error || new Error('Image storage was interrupted.')) }
  })
}

async function readAsset(id) {
  const db = await openAssetDatabase()
  return new Promise((resolve, reject) => {
    const request = db.transaction('assets', 'readonly').objectStore('assets').get(id)
    request.onsuccess = () => { db.close(); resolve(request.result || null) }
    request.onerror = () => { db.close(); reject(request.error || new Error('Could not read an uploaded image.')) }
  })
}

async function removeAsset(id) {
  const db = await openAssetDatabase()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('assets', 'readwrite')
    transaction.objectStore('assets').delete(id)
    transaction.oncomplete = () => { db.close(); resolve() }
    transaction.onerror = () => { db.close(); reject(transaction.error || new Error('Could not remove an uploaded image.')) }
    transaction.onabort = () => { db.close(); reject(transaction.error || new Error('Image removal was interrupted.')) }
  })
}

function useStoredCollection(key, initialValue, serialize = JSON.stringify) {
  const [items, setItems] = useState(() => {
    try {
      const stored = localStorage.getItem(key)
      return stored ? JSON.parse(stored) : initialValue
    } catch (error) {
      console.error(`Could not load ${key} from browser storage.`, error)
      return initialValue
    }
  })
  const itemsRef = useRef(items)
  const [storageError, setStorageError] = useState(false)

  const update = useCallback((nextItems) => {
    const next = typeof nextItems === 'function' ? nextItems(itemsRef.current) : nextItems
    itemsRef.current = next
    setItems(next)
    try {
      localStorage.setItem(key, serialize(next))
      setStorageError(false)
    } catch (error) {
      console.error(`Could not save ${key} to browser storage.`, error)
      setStorageError(true)
    }
  }, [key, serialize])

  return [items, update, storageError]
}

const iconPaths = {
  grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /></>,
  image: <><rect x="3" y="3" width="18" height="18" rx="3" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="m21 15-5-5L5 21" /></>,
  users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
  user: <><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></>,
  upload: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m17 8-5-5-5 5M12 3v12" /></>,
  search: <><circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" /></>,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
  chevron: <path d="m9 18 6-6-6-6" />,
  arrow: <><path d="M7 17 17 7M7 7h10v10" /></>,
  clock: <><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></>,
  check: <path d="m5 12 4 4L19 6" />,
  close: <><path d="m18 6-12 12M6 6l12 12" /></>,
  dots: <><circle cx="12" cy="5" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="12" cy="19" r="1" /></>,
}

function Icon({ name, size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {iconPaths[name]}
    </svg>
  )
}

function formatCount(value) {
  return new Intl.NumberFormat('en-US').format(value)
}

export default function Admin() {
  const [albums, setAlbums, albumsStorageError] = useStoredCollection(storageKeys.albums, seedAlbums, serializeAlbums)
  const [channels, setChannels, channelsStorageError] = useStoredCollection(storageKeys.channels, seedChannels)
  const [models, setModels, modelsStorageError] = useStoredCollection(storageKeys.models, seedModels)
  const [section, setSection] = useState('Overview')
  const [query, setQuery] = useState('')
  const [modal, setModal] = useState(null)
  const [editingItem, setEditingItem] = useState(null)
  const [toast, setToast] = useState('')
  const [uploadMode, setUploadMode] = useState('new')
  const [selectedFiles, setSelectedFiles] = useState([])
  const [selectedAlbum, setSelectedAlbum] = useState('')
  const [dragging, setDragging] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [mediaStorageError, setMediaStorageError] = useState(false)
  const assetUrls = useRef(new Map())
  const searchInputRef = useRef(null)

  useEffect(() => {
    if (!toast) return undefined
    const timer = window.setTimeout(() => setToast(''), 3200)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    const focusSearch = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchInputRef.current?.focus()
      }
    }
    window.addEventListener('keydown', focusSearch)
    return () => window.removeEventListener('keydown', focusSearch)
  }, [])

  useEffect(() => {
    let cancelled = false
    const missingAssets = albums.filter((album) => album.imageAssetId && !assetUrls.current.has(album.imageAssetId))
    if (!missingAssets.length) return undefined
    Promise.all(missingAssets.map(async (album) => ({ id: album.imageAssetId, blob: await readAsset(album.imageAssetId) })))
      .then((assets) => {
        if (cancelled) return
        const loaded = new Map()
        assets.forEach(({ id, blob }) => {
          if (!blob) return
          const url = URL.createObjectURL(blob)
          assetUrls.current.set(id, url)
          loaded.set(id, url)
        })
        if (loaded.size) {
          setAlbums((current) => current.map((album) => !album.cover && loaded.has(album.imageAssetId) ? { ...album, cover: loaded.get(album.imageAssetId) } : album))
        }
      })
      .catch((error) => {
        console.error('Could not restore uploaded images from browser storage.', error)
        setMediaStorageError(true)
      })
    return () => { cancelled = true }
  }, [albums, setAlbums])

  useEffect(() => () => {
    assetUrls.current.forEach((url) => URL.revokeObjectURL(url))
    assetUrls.current.clear()
  }, [])

  const filteredAlbums = useMemo(() => albums.filter((album) => album.name.toLowerCase().includes(query.toLowerCase())), [albums, query])
  const filteredChannels = useMemo(() => channels.filter((channel) => `${channel.name} ${channel.category}`.toLowerCase().includes(query.toLowerCase())), [channels, query])
  const filteredModels = useMemo(() => models.filter((model) => `${model.name} ${model.handle}`.toLowerCase().includes(query.toLowerCase())), [models, query])
  const storageError = albumsStorageError || channelsStorageError || modelsStorageError || mediaStorageError

  function navigate(nextSection) {
    setSection(nextSection)
    setQuery('')
  }

  function openUpload() {
    selectedFiles.forEach(({ previewUrl }) => URL.revokeObjectURL(previewUrl))
    setSelectedFiles([])
    setSelectedAlbum(albums[0]?.id || '')
    setUploadMode('new')
    setModal('upload')
  }

  function openEntityForm(type, item = null) {
    setEditingItem(item)
    setModal(type)
  }

  function saveEntity(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const name = String(form.get('name') || '').trim()
    if (!name) return
    const image = String(form.get('image') || '').trim()
    const status = String(form.get('status') || '')
    const id = editingItem?.id || `${modal[0]}-${Date.now()}`
    const next = modal === 'channel'
      ? { id, name, category: String(form.get('category') || 'Uncategorized').trim(), image: image || 'https://picsum.photos/seed/new-channel/120/120', status: status || 'Active', albums: editingItem?.albums || 0 }
      : { id, name, handle: String(form.get('handle') || `@${name.toLowerCase().replace(/\s+/g, '')}`).trim(), image: image || 'https://picsum.photos/seed/new-model/120/120', status: status || 'Pending', albums: editingItem?.albums || 0 }

    if (modal === 'channel') {
      setChannels((current) => editingItem ? current.map((item) => item.id === id ? next : item) : [next, ...current])
    } else {
      setModels((current) => editingItem ? current.map((item) => item.id === id ? next : item) : [next, ...current])
    }
    setToast(`${modal === 'channel' ? 'Channel' : 'Model'} ${editingItem ? 'updated' : 'created'}`)
    setModal(null)
    setEditingItem(null)
  }

  function deleteItem(kind, item) {
    if (!window.confirm(`Delete “${item.name}”? This action cannot be undone.`)) return
    const setters = { album: setAlbums, channel: setChannels, model: setModels }
    setters[kind]((current) => current.filter((entry) => entry.id !== item.id))
    if (kind === 'album') {
      (item.imageAssetIds || []).forEach((id) => {
        const url = assetUrls.current.get(id)
        if (url) URL.revokeObjectURL(url)
        assetUrls.current.delete(id)
        removeAsset(id).catch((error) => {
          console.error(`Could not remove stored image ${id}.`, error)
          setMediaStorageError(true)
        })
      })
    }
    setToast(`${kind[0].toUpperCase()}${kind.slice(1)} deleted`)
  }

  function handleFiles(files) {
    const imageFiles = Array.from(files).filter((file) => file.type.startsWith('image/'))
    if (!imageFiles.length) {
      setToast('Choose image files to upload')
      return
    }
    setSelectedFiles((current) => [...current, ...imageFiles.map((file) => ({ file, previewUrl: URL.createObjectURL(file) }))])
  }

  async function saveUpload(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const albumName = String(form.get('albumName') || '').trim()
    if (!selectedFiles.length) {
      setToast('Add at least one image to continue')
      return
    }
    const targetAlbum = uploadMode === 'existing' ? albums.find((album) => album.id === selectedAlbum) : null
    if (uploadMode === 'existing' && !targetAlbum) {
      setToast('Choose an album for these images')
      return
    }
    if (uploadMode === 'new' && !albumName) {
      setToast('Give your new album a name')
      return
    }
    if (isSaving) return
    setIsSaving(true)
    let storedAssets = []
    try {
      for (const { file } of selectedFiles) {
        const id = await storeAsset(file)
        const url = URL.createObjectURL(file)
        assetUrls.current.set(id, url)
        storedAssets.push({ id, url })
      }
    } catch (error) {
      console.error('Could not save uploaded images.', error)
      storedAssets.forEach(({ id, url }) => {
        URL.revokeObjectURL(url)
        assetUrls.current.delete(id)
        removeAsset(id).catch((cleanupError) => console.error(`Could not remove incomplete image ${id}.`, cleanupError))
      })
      setMediaStorageError(true)
      setToast('Images could not be saved in this browser')
      setIsSaving(false)
      return
    }
    setMediaStorageError(false)
    setIsSaving(false)
    const assetIds = storedAssets.map(({ id }) => id)
    if (uploadMode === 'existing') {
      setAlbums((current) => current.map((album) => album.id === targetAlbum.id
        ? { ...album, photos: album.photos + selectedFiles.length, imageAssetIds: [...(album.imageAssetIds || []), ...assetIds], imageAssetId: album.imageAssetId || (!album.cover ? assetIds[0] : undefined), cover: album.cover || storedAssets[0].url, date: 'Just now' }
        : album))
      setToast(`${selectedFiles.length} image${selectedFiles.length === 1 ? '' : 's'} added to ${targetAlbum.name}`)
    } else {
      setAlbums((current) => [{
        id: `a-${Date.now()}`,
        name: albumName,
        cover: storedAssets[0].url,
        imageAssetId: assetIds[0],
        imageAssetIds: assetIds,
        photos: selectedFiles.length,
        status: 'Draft',
        date: 'Just now',
      }, ...current])
      setToast(`${albumName} created with ${selectedFiles.length} image${selectedFiles.length === 1 ? '' : 's'}`)
    }
    selectedFiles.forEach(({ previewUrl }) => URL.revokeObjectURL(previewUrl))
    setSelectedFiles([])
    setModal(null)
  }

  function getSearchPlaceholder() {
    if (section === 'Albums') return 'Search albums'
    if (section === 'Channels') return 'Search channels'
    if (section === 'Models') return 'Search models'
    return 'Search your library'
  }

  const navItems = [
    { label: 'Overview', icon: 'grid' },
    { label: 'Albums', icon: 'image', count: albums.length },
    { label: 'Channels', icon: 'users', count: channels.length },
    { label: 'Models', icon: 'user', count: models.length },
  ]

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <a className="admin-brand" href="/admin" aria-label="Studio home">
          <span className="admin-brand-mark">p.</span>
          <span className="admin-brand-copy">STUDIO<span>CONTENT MANAGER</span></span>
        </a>
        <div className="admin-workspace">
          <div className="workspace-avatar">P</div>
          <div><strong>PornPics Studio</strong><span>Workspace</span></div>
          <Icon name="chevron" size={15} />
        </div>
        <div className="sidebar-label">WORKSPACE</div>
        <nav className="admin-nav" aria-label="Dashboard sections">
          {navItems.map((item) => (
            <button key={item.label} type="button" className={`admin-nav-item${section === item.label ? ' is-active' : ''}`} onClick={() => navigate(item.label)}>
              <Icon name={item.icon} />
              <span>{item.label}</span>
              {item.count !== undefined && <span className="nav-count">{item.count}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-upload-card">
          <div className="upload-card-icon"><Icon name="upload" size={17} /></div>
          <strong>Have something new?</strong>
          <p>Add photos to your library or start a new album.</p>
          <button type="button" onClick={openUpload}>Upload media <span>↗</span></button>
        </div>
        <div className="sidebar-bottom">
          <div className="admin-user-avatar">AC</div>
          <div className="sidebar-user"><strong>Alex Carter</strong><span>Administrator</span></div>
          <button type="button" className="icon-button sidebar-more" aria-label="Account options"><Icon name="dots" /></button>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div className="admin-breadcrumb"><span>Studio</span><Icon name="chevron" size={14} /><strong>{section}</strong></div>
          <div className="admin-top-actions">
            <label className="admin-search">
              <Icon name="search" size={17} />
              <input ref={searchInputRef} value={query} onChange={(event) => setQuery(event.target.value)} placeholder={getSearchPlaceholder()} aria-label={getSearchPlaceholder()} />
              <kbd>⌘ K</kbd>
            </label>
            <a className="view-site-link" href="/">View site <Icon name="arrow" size={15} /></a>
            <button type="button" className="admin-profile" aria-label="Signed in as Alex Carter"><span>AC</span></button>
          </div>
        </header>

        <div className="admin-content">
          {storageError && <div className="storage-warning" role="status">Changes are visible in this session, but browser storage is unavailable. Check your storage settings and try again.</div>}
          {section === 'Overview' && (
            <Overview albums={albums} channels={channels} models={models} onNavigate={navigate} onUpload={openUpload} onEdit={(item) => openEntityForm('album', item)} />
          )}
          {section === 'Albums' && (
            <AlbumSection albums={filteredAlbums} onUpload={openUpload} onEdit={(item) => openEntityForm('album', item)} onDelete={(item) => deleteItem('album', item)} />
          )}
          {section === 'Channels' && (
            <EntitySection title="Channels" description="Organize your work into collections people can follow." noun="channel" items={filteredChannels} onCreate={() => openEntityForm('channel')} onEdit={(item) => openEntityForm('channel', item)} onDelete={(item) => deleteItem('channel', item)} />
          )}
          {section === 'Models' && (
            <EntitySection title="Models" description="Manage profiles and the people featured in your library." noun="model" items={filteredModels} onCreate={() => openEntityForm('model')} onEdit={(item) => openEntityForm('model', item)} onDelete={(item) => deleteItem('model', item)} />
          )}
        </div>
      </main>

      {modal === 'upload' && (
        <Modal title="Add to your library" description="Bring your latest photos into the studio." onClose={() => { if (isSaving) return; selectedFiles.forEach(({ previewUrl }) => URL.revokeObjectURL(previewUrl)); setSelectedFiles([]); setModal(null) }} wide>
          <form className="admin-form upload-form" onSubmit={saveUpload}>
            <div className="upload-mode-switch" role="tablist" aria-label="Upload destination">
              <button type="button" role="tab" aria-selected={uploadMode === 'new'} className={uploadMode === 'new' ? 'is-active' : ''} onClick={() => setUploadMode('new')}>Create an album</button>
              <button type="button" role="tab" aria-selected={uploadMode === 'existing'} className={uploadMode === 'existing' ? 'is-active' : ''} onClick={() => setUploadMode('existing')}>Add to an album</button>
            </div>
            {uploadMode === 'new'
              ? <label className="form-field"><span>Album name <i>*</i></span><input name="albumName" placeholder="e.g. A little bit of summer" required /></label>
              : <label className="form-field"><span>Choose album <i>*</i></span><select value={selectedAlbum} onChange={(event) => setSelectedAlbum(event.target.value)} required>{albums.map((album) => <option key={album.id} value={album.id}>{album.name}</option>)}</select></label>}
            <div className={`dropzone${dragging ? ' is-dragging' : ''}`} onDragOver={(event) => { event.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)} onDrop={(event) => { event.preventDefault(); setDragging(false); handleFiles(event.dataTransfer.files) }}>
              <input type="file" accept="image/*" multiple aria-label="Choose image files" onChange={(event) => { handleFiles(event.target.files); event.target.value = '' }} />
              <span className="dropzone-icon"><Icon name="upload" size={22} /></span>
              <strong>Drop your images here, or <em>browse files</em></strong>
              <span>JPG, PNG, WEBP or GIF · Select multiple images</span>
            </div>
            {selectedFiles.length > 0 && (
              <div className="selected-files">
                <div className="selected-files-heading"><strong>{selectedFiles.length} image{selectedFiles.length === 1 ? '' : 's'} selected</strong><button type="button" onClick={() => { selectedFiles.forEach(({ previewUrl }) => URL.revokeObjectURL(previewUrl)); setSelectedFiles([]) }}>Remove all</button></div>
                <div className="upload-previews">{selectedFiles.map(({ file, previewUrl }, index) => <div className="upload-preview" key={`${file.name}-${index}`}><img src={previewUrl} alt="" /><button type="button" aria-label={`Remove ${file.name}`} onClick={() => { URL.revokeObjectURL(previewUrl); setSelectedFiles((current) => current.filter((_, fileIndex) => fileIndex !== index)) }}><Icon name="close" size={13} /></button></div>)}</div>
              </div>
            )}
            <div className="modal-actions"><button type="button" className="button-secondary" disabled={isSaving} onClick={() => { selectedFiles.forEach(({ previewUrl }) => URL.revokeObjectURL(previewUrl)); setSelectedFiles([]); setModal(null) }}>Cancel</button><button type="submit" className="button-primary" disabled={isSaving}><Icon name="upload" size={16} /> {isSaving ? 'Saving images…' : `Upload ${selectedFiles.length ? `${selectedFiles.length} image${selectedFiles.length === 1 ? '' : 's'}` : 'images'}`}</button></div>
          </form>
        </Modal>
      )}

      {(modal === 'channel' || modal === 'model') && (
        <Modal title={`${editingItem ? 'Edit' : 'Create'} ${modal}`} description={modal === 'channel' ? 'Set up a collection to group related albums.' : 'Add a new profile to your studio.'} onClose={() => { setModal(null); setEditingItem(null) }}>
          <form className="admin-form" onSubmit={saveEntity}>
            <label className="form-field"><span>{modal === 'channel' ? 'Channel name' : 'Model name'} <i>*</i></span><input name="name" defaultValue={editingItem?.name || ''} placeholder={modal === 'channel' ? 'e.g. The Sunday Edit' : 'e.g. Maya Chen'} required /></label>
            {modal === 'channel'
              ? <label className="form-field"><span>Category</span><input name="category" defaultValue={editingItem?.category || ''} placeholder="e.g. Lifestyle" /></label>
              : <label className="form-field"><span>Handle</span><input name="handle" defaultValue={editingItem?.handle || ''} placeholder="@username" /></label>}
            <label className="form-field"><span>Profile image URL</span><input name="image" type="url" defaultValue={editingItem?.image || ''} placeholder="https://example.com/image.jpg" /></label>
            <label className="form-field"><span>Status</span><select name="status" defaultValue={editingItem?.status || (modal === 'channel' ? 'Active' : 'Pending')}><option>{modal === 'channel' ? 'Active' : 'Pending'}</option><option>{modal === 'channel' ? 'Paused' : 'Verified'}</option></select></label>
            <div className="modal-actions"><button type="button" className="button-secondary" onClick={() => { setModal(null); setEditingItem(null) }}>Cancel</button><button type="submit" className="button-primary">{editingItem ? 'Save changes' : `Create ${modal}`}</button></div>
          </form>
        </Modal>
      )}

      {modal === 'album' && (
        <Modal title="Edit album" description="Update the details for this album." onClose={() => { setModal(null); setEditingItem(null) }}>
          <form className="admin-form" onSubmit={(event) => {
            event.preventDefault()
            const form = new FormData(event.currentTarget)
            const name = String(form.get('name') || '').trim()
            if (!name) return
            setAlbums((current) => current.map((album) => album.id === editingItem.id ? { ...album, name, status: String(form.get('status')) } : album))
            setToast('Album updated')
            setModal(null)
            setEditingItem(null)
          }}>
            <label className="form-field"><span>Album name <i>*</i></span><input name="name" defaultValue={editingItem?.name || ''} required /></label>
            <label className="form-field"><span>Status</span><select name="status" defaultValue={editingItem?.status || 'Draft'}><option>Published</option><option>Draft</option></select></label>
            <div className="modal-actions"><button type="button" className="button-secondary" onClick={() => setModal(null)}>Cancel</button><button type="submit" className="button-primary">Save changes</button></div>
          </form>
        </Modal>
      )}

      {toast && <div className="admin-toast" role="status"><span><Icon name="check" size={16} /></span>{toast}</div>}
    </div>
  )
}

function Overview({ albums, channels, models, onNavigate, onUpload, onEdit }) {
  const publishedCount = albums.filter((album) => album.status === 'Published').length
  const photoCount = albums.reduce((total, album) => total + album.photos, 0)
  return (
    <>
      <div className="page-heading overview-heading">
        <div><div className="eyebrow"><span className="live-dot" /> YOUR STUDIO, AT A GLANCE</div><h1>Welcome back, Alex<span>.</span></h1><p>Everything you need to keep your library looking its best.</p></div>
        <button type="button" className="button-primary" onClick={onUpload}><Icon name="plus" size={17} /> Upload media</button>
      </div>
      <div className="stats-grid">
        <StatCard icon="image" label="Total photos" value={formatCount(photoCount)} trend={`${albums.length} albums`} note="in your library" tone="pink" />
        <StatCard icon="grid" label="Albums" value={formatCount(albums.length)} trend={`${publishedCount} live`} note="published albums" tone="purple" />
        <StatCard icon="users" label="Channels" value={formatCount(channels.length)} trend="All systems go" note="your collections" tone="blue" />
        <StatCard icon="user" label="Models" value={formatCount(models.length)} trend={`${models.filter((model) => model.status === 'Verified').length} verified`} note="in your roster" tone="green" />
      </div>
      <section className="overview-feature">
        <div className="feature-copy"><span className="feature-kicker">A GOOD PLACE TO START</span><h2>Your next favorite<br />album is one upload away.</h2><p>Bring a new set of images together and give it a home in your library.</p><button type="button" className="feature-button" onClick={onUpload}>Create an album <Icon name="arrow" size={15} /></button></div>
        <div className="feature-art" aria-hidden="true"><div className="feature-image feature-image-back"><img src="https://picsum.photos/seed/editorial07/480/600" alt="" /></div><div className="feature-image feature-image-front"><img src="https://picsum.photos/seed/editorial08/480/600" alt="" /></div><div className="feature-orbit">NEW<br />STORIES</div></div>
      </section>
      <section className="recent-section">
        <div className="section-heading"><div><span className="eyebrow">FRESH FROM YOUR LIBRARY</span><h2>Recently updated</h2></div><button type="button" className="text-link" onClick={() => onNavigate('Albums')}>All albums <Icon name="arrow" size={14} /></button></div>
        <div className="recent-grid">{albums.slice(0, 3).map((album) => <button type="button" className="recent-card" key={album.id} onClick={() => onEdit(album)}><div className="recent-card-image"><img src={album.cover || fallbackCover} alt="" /><span className={`status-pill ${album.status === 'Draft' ? 'status-draft' : 'status-published'}`}>{album.status}</span><span className="recent-card-action"><Icon name="arrow" size={15} /></span></div><div className="recent-card-info"><div><strong>{album.name}</strong><span>{album.photos} photos · {album.date}</span></div><Icon name="chevron" size={16} /></div></button>)}</div>
      </section>
      <div className="overview-footer"><span><Icon name="clock" size={15} /> Your studio is up to date</span><button type="button" onClick={() => onNavigate('Channels')}>Manage your channels <Icon name="arrow" size={14} /></button></div>
    </>
  )
}

function StatCard({ icon, label, value, trend, note, tone }) {
  return <article className="stat-card"><div className={`stat-icon stat-${tone}`}><Icon name={icon} size={19} /></div><span className="stat-label">{label}</span><div className="stat-value">{value}</div><div className="stat-note"><span>{trend}</span>{note}</div></article>
}

function AlbumSection({ albums, onUpload, onEdit, onDelete }) {
  return (
    <>
      <div className="page-heading">
        <div><div className="eyebrow">YOUR COLLECTIONS</div><h1>Albums<span>.</span></h1><p>Curate your images into collections worth coming back to.</p></div>
        <button type="button" className="button-primary" onClick={onUpload}><Icon name="plus" size={17} /> New album</button>
      </div>
      <div className="collection-toolbar"><div className="result-count">{albums.length} {albums.length === 1 ? 'album' : 'albums'}</div><span className="sort-select">Recently updated <span>⌄</span></span></div>
      {albums.length === 0 ? <EmptyState title="No albums found" description="Try a different search or create a new album." action={onUpload} /> : <div className="album-grid">{albums.map((album, index) => <article className="album-card" key={album.id} style={{ '--card-index': index }}><div className="album-cover"><img src={album.cover || fallbackCover} alt="" /><span className={`status-pill ${album.status === 'Draft' ? 'status-draft' : 'status-published'}`}>{album.status}</span><button type="button" className="album-menu" aria-label={`Edit ${album.name}`} onClick={() => onEdit(album)}><Icon name="dots" /></button><div className="album-cover-bottom"><span>{String(album.photos).padStart(2, '0')} <small>PHOTOS</small></span><button type="button" onClick={() => onEdit(album)} aria-label={`Open ${album.name}`}><Icon name="arrow" size={17} /></button></div></div><div className="album-card-info"><div><h3>{album.name}</h3><span><Icon name="clock" size={13} /> {album.date}</span></div><button type="button" className="row-delete" aria-label={`Delete ${album.name}`} onClick={() => onDelete(album)}><Icon name="dots" /></button></div></article>)}</div>}
    </>
  )
}

function EntitySection({ title, description, noun, items, onCreate, onEdit, onDelete }) {
  const isChannel = noun === 'channel'
  return (
    <>
      <div className="page-heading">
        <div><div className="eyebrow">{isChannel ? 'CURATE YOUR COLLECTIONS' : 'THE PEOPLE BEHIND THE STORIES'}</div><h1>{title}<span>.</span></h1><p>{description}</p></div>
        <button type="button" className="button-primary" onClick={onCreate}><Icon name="plus" size={17} /> Add {noun}</button>
      </div>
      <div className="collection-toolbar"><div className="result-count">{items.length} {items.length === 1 ? noun : `${noun}s`}</div><span className="sort-select">Recently added <span>⌄</span></span></div>
      {items.length === 0 ? <EmptyState title={`No ${noun}s found`} description="Try a different search or add a new profile." action={onCreate} /> : <div className="entity-table-wrap"><table className="entity-table"><thead><tr><th>{isChannel ? 'CHANNEL' : 'MODEL'}</th><th>{isChannel ? 'CATEGORY' : 'HANDLE'}</th><th>ALBUMS</th><th>STATUS</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>{items.map((item) => <tr key={item.id}><td><div className="entity-name"><img src={item.image} alt="" /><div><strong>{item.name}</strong><span>Added to your studio</span></div></div></td><td><span className="entity-meta">{isChannel ? item.category : item.handle}</span></td><td><span className="entity-albums">{String(item.albums).padStart(2, '0')} <small>albums</small></span></td><td><span className={`entity-status ${item.status === 'Active' || item.status === 'Verified' ? 'is-good' : 'is-pending'}`}><i />{item.status}</span></td><td><div className="entity-actions"><button type="button" onClick={() => onEdit(item)}>Edit</button><button type="button" aria-label={`Delete ${item.name}`} onClick={() => onDelete(item)}><Icon name="dots" /></button></div></td></tr>)}</tbody></table></div>}
    </>
  )
}

function EmptyState({ title, description, action }) {
  return <div className="empty-state"><span><Icon name="image" size={22} /></span><h2>{title}</h2><p>{description}</p><button type="button" className="button-secondary" onClick={action}>Create new</button></div>
}

function Modal({ title, description, onClose, children, wide = false }) {
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])
  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className={`admin-modal${wide ? ' admin-modal-wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="modal-heading"><div><span className="eyebrow">PORN PICS STUDIO</span><h2 id="modal-title">{title}</h2><p>{description}</p></div><button type="button" className="icon-button" aria-label="Close dialog" onClick={onClose}><Icon name="close" /></button></div>
        {children}
      </section>
    </div>
  )
}
