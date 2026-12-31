import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { createThumbnailFile, deleteAlbumMedia, deleteMediaObject, loadCatalog, saveCatalog, uploadMedia } from '../services/media'
import { useGoogleAuth } from '../contexts/GoogleAuthContext'
import AuthenticatedImage from '../components/shared/AuthenticatedImage'
import JoyReactorDownloader from './JoyReactorDownloader'
import './Admin.css'

const seedAlbums = []

const seedChannels = []

const seedModels = []

function useCollection(initialValue) {
  return useState(initialValue)
}

const iconPaths = {
  grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /></>,
  image: <><rect x="3" y="3" width="18" height="18" rx="3" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="m21 15-5-5L5 21" /></>,
  users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
  user: <><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></>,
  upload: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m17 8-5-5-5 5M12 3v12" /></>,
  download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="M7 10l5 5 5-5M12 15V3" /></>,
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

function parseCommaSeparatedValues(value) {
  return [...new Set(String(value || '').split(',').map((item) => item.trim()).filter(Boolean))]
}

export default function Admin() {
  const [albums, setAlbums] = useCollection(seedAlbums)
  const [channels, setChannels] = useCollection(seedChannels)
  const [models, setModels] = useCollection(seedModels)
  const { token, user, signOut } = useGoogleAuth()
  const [section, setSection] = useState('Overview')
  const [query, setQuery] = useState('')
  const [modal, setModal] = useState(null)
  const [editingItem, setEditingItem] = useState(null)
  const [toast, setToast] = useState('')
  const [uploadMode, setUploadMode] = useState('new')
  const [selectedFiles, setSelectedFiles] = useState([])
  const [uploadProgress, setUploadProgress] = useState(null)
  const [selectedAlbum, setSelectedAlbum] = useState('')
  const [albumSearchQuery, setAlbumSearchQuery] = useState('')
  const [dragging, setDragging] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [mediaStorageError, setMediaStorageError] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [profileImageFile, setProfileImageFile] = useState(null)
  const [profileImagePreview, setProfileImagePreview] = useState('')
  const [albumCarouselControls, setAlbumCarouselControls] = useState({ previous: false, next: false })
  const albumPickerRef = useRef(null)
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
    setIsLoading(true)
    loadCatalog(token)
      .then((catalog) => {
        if (cancelled) return
        setAlbums(Array.isArray(catalog.albums) ? catalog.albums : [])
        setChannels(Array.isArray(catalog.channels) ? catalog.channels : [])
        setModels(Array.isArray(catalog.models) ? catalog.models : [])
        setMediaStorageError(false)
      })
      .catch((error) => {
        console.error('Could not load the R2 catalog.', error)
        setMediaStorageError(true)
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })
    return () => { cancelled = true }
  }, [setAlbums, setChannels, setModels, token])

  const filteredAlbums = useMemo(() => albums.filter((album) => album.name.toLowerCase().includes(query.toLowerCase())), [albums, query])
  const filteredChannels = useMemo(() => channels.filter((channel) => `${channel.name} ${channel.category}`.toLowerCase().includes(query.toLowerCase())), [channels, query])
  const filteredModels = useMemo(() => models.filter((model) => `${model.name} ${model.handle}`.toLowerCase().includes(query.toLowerCase())), [models, query])
  const filteredUploadAlbums = useMemo(() => {
    const search = albumSearchQuery.trim().toLowerCase()
    if (!search) return albums
    return albums.filter((album) => {
      const modelNames = Array.isArray(album.nstars) ? album.nstars : []
      const albumMatches = String(album.name || '').toLowerCase().includes(search)
        || modelNames.some((name) => String(name).toLowerCase().includes(search))
      const modelMatches = models.some((model) => (
        `${model.name || ''} ${model.handle || ''}`.toLowerCase().includes(search)
        && modelNames.some((name) => String(name).toLowerCase() === String(model.name || '').toLowerCase())
      ))
      return albumMatches || modelMatches
    })
  }, [albums, albumSearchQuery, models])
  const storageError = mediaStorageError

  useEffect(() => {
    const carousel = albumPickerRef.current
    if (!carousel || modal !== 'upload' || uploadMode !== 'existing') return undefined

    const updateControls = () => {
      const maxScroll = carousel.scrollWidth - carousel.clientWidth
      setAlbumCarouselControls((current) => {
        const next = {
          previous: carousel.scrollLeft > 1,
          next: carousel.scrollLeft < maxScroll - 1,
        }
        return current.previous === next.previous && current.next === next.next ? current : next
      })
    }

    updateControls()
    carousel.addEventListener('scroll', updateControls, { passive: true })
    window.addEventListener('resize', updateControls)
    return () => {
      carousel.removeEventListener('scroll', updateControls)
      window.removeEventListener('resize', updateControls)
    }
  }, [filteredUploadAlbums, modal, uploadMode])

  function scrollAlbumPicker(direction) {
    const carousel = albumPickerRef.current
    if (!carousel) return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    carousel.scrollBy({
      left: direction * carousel.clientWidth * 0.8,
      behavior: reducedMotion ? 'auto' : 'smooth',
    })
  }

  function navigate(nextSection) {
    setSection(nextSection)
    setQuery('')
  }

  function openUpload() {
    selectedFiles.forEach(({ previewUrl }) => URL.revokeObjectURL(previewUrl))
    setSelectedFiles([])
    setUploadProgress(null)
    setSelectedAlbum(albums[0]?.id || '')
    setAlbumSearchQuery('')
    setUploadMode('new')
    setModal('upload')
  }

  function openEntityForm(type, item = null) {
    setEditingItem(item)
    if (profileImagePreview && !profileImagePreview.startsWith('http')) {
      URL.revokeObjectURL(profileImagePreview)
    }
    setProfileImageFile(null)
    setProfileImagePreview(item?.image || '')
    setModal(type)
  }

  async function saveEntity(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const name = String(form.get('name') || '').trim()
    if (!name) return
    let image = String(form.get('image') || '').trim()
    let imageThumb = editingItem?.imageThumb || image
    if (profileImageFile) {
      try {
        const uploaded = await uploadMedia(profileImageFile, `${modal}-images`, token)
        image = uploaded.url
        const thumbnailFile = await createThumbnailFile(profileImageFile)
        if (thumbnailFile) {
          const thumbnail = await uploadMedia(thumbnailFile, `${modal}-images`, token)
          imageThumb = thumbnail.url
        } else {
          imageThumb = image
        }
      } catch (error) {
        console.error('Could not upload profile image.', error)
        setMediaStorageError(true)
        setToast(error.message || 'Image upload failed')
        return
      }
    }
    const status = String(form.get('status') || '')
    const id = editingItem?.id || `${modal[0]}-${Date.now()}`
    const next = modal === 'channel'
      ? { id, name, category: String(form.get('category') || 'Uncategorized').trim(), image, imageThumb, status: status || 'Active', albums: editingItem?.albums || 0 }
      : { id, name, handle: String(form.get('handle') || `@${name.toLowerCase().replace(/\s+/g, '')}`).trim(), image, imageThumb, status: status || 'Pending', albums: editingItem?.albums || 0 }

    const collection = modal === 'channel' ? 'channels' : 'models'
    const current = collection === 'channels' ? channels : models
    const records = editingItem
      ? current.map((item) => item.id === id ? next : item)
      : [next, ...current]
    try {
      await saveCatalog(collection, records, token)
    } catch (error) {
      console.error(`Could not save the ${collection} catalog.`, error)
      setMediaStorageError(true)
      setToast(error.message)
      return
    }
    if (collection === 'channels') setChannels(records)
    else setModels(records)
    setToast(`${modal === 'channel' ? 'Channel' : 'Model'} ${editingItem ? 'updated' : 'created'}`)
    setModal(null)
    setEditingItem(null)
    if (profileImagePreview && !profileImagePreview.startsWith('http')) URL.revokeObjectURL(profileImagePreview)
    setProfileImageFile(null)
    setProfileImagePreview('')
  }

  async function deleteItem(kind, item) {
    if (!window.confirm(`Delete “${item.name}”? This action cannot be undone.`)) return
    const collection = kind === 'album' ? 'albums' : `${kind}s`
    const current = kind === 'album' ? albums : kind === 'channel' ? channels : models
    const records = current.filter((entry) => entry.id !== item.id)
    try {
      await saveCatalog(collection, records, token)
      if (kind === 'album') await deleteAlbumMedia(item.id, token)
    } catch (error) {
      console.error(`Could not delete the ${kind}.`, error)
      setMediaStorageError(true)
      setToast(error.message)
      return
    }
    const setters = { album: setAlbums, channel: setChannels, model: setModels }
    setters[kind](records)
    setToast(`${kind[0].toUpperCase()}${kind.slice(1)} deleted`)
  }

  function handleFiles(files) {
    const imageFiles = Array.from(files).filter((file) => file.type.startsWith('image/') || file.type.startsWith('video/'))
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
    const channelId = String(form.get('channelId') || '')
    const channel = channels.find((item) => String(item.id) === channelId)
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
    setUploadProgress({ completed: 0, total: selectedFiles.length })
    const albumId = targetAlbum?.id || `a-${crypto.randomUUID()}`
    const uploadedAssets = []
    let records
    try {
      for (const [index, { file }] of selectedFiles.entries()) {
        const original = await uploadMedia(file, albumId, token)
        const thumbnailFile = await createThumbnailFile(file)
        const thumbnail = thumbnailFile ? await uploadMedia(thumbnailFile, albumId, token) : null
        uploadedAssets.push({ file, ...original, thumb: thumbnail?.url || original.url, thumbKey: thumbnail?.key || null })
        setUploadProgress({ completed: index + 1, total: selectedFiles.length })
      }
      const images = uploadedAssets.map(({ key, url, contentType, thumb, thumbKey }) => ({ id: key, key, thumb, thumbKey, url, type: contentType }))
      records = uploadMode === 'existing'
        ? albums.map((album) => album.id === targetAlbum.id
            ? {
                ...album,
                photos: album.photos + uploadedAssets.length,
                images: [...(album.images || []), ...images],
                imageAssetIds: [...(album.imageAssetIds || []), ...uploadedAssets.map(({ key }) => key)],
                cover: album.cover || images[0].url,
                date: 'Just now',
              }
            : album)
        : [{
            id: albumId,
            name: albumName,
            cover: images[0].url,
            images,
            imageAssetId: images[0].key,
            imageAssetIds: images.map(({ key }) => key),
            photos: uploadedAssets.length,
            nstars: parseCommaSeparatedValues(form.get('nstars')),
            tags: parseCommaSeparatedValues(form.get('tags')),
            channelId: channel?.id || '',
            channelName: channel?.name || '',
            status: 'Published',
            date: 'Just now',
          }, ...albums]
      await saveCatalog('albums', records, token)
    } catch (error) {
      console.error('Could not save uploaded images to R2.', error)
      await Promise.all(uploadedAssets.flatMap(({ key, thumbKey }) => [key, thumbKey].filter(Boolean)).map((key) => deleteMediaObject(key, token).catch((cleanupError) => {
        console.error(`Could not clean up uploaded image ${key}.`, cleanupError)
      })))
      setMediaStorageError(true)
      setToast(error.message || 'Images could not be saved to R2')
      setIsSaving(false)
      setUploadProgress(null)
      return
    }
    setMediaStorageError(false)
    setIsSaving(false)
    setUploadProgress(null)
    setAlbums(records)
    if (uploadMode === 'existing') {
      setToast(`${selectedFiles.length} image${selectedFiles.length === 1 ? '' : 's'} added to ${targetAlbum.name}`)
    } else {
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
    { label: 'Downloader', icon: 'download' },
  ]

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <Link className="admin-brand" to="/admin" aria-label="Studio home">
          <span className="admin-brand-mark">p.</span>
          <span className="admin-brand-copy">STUDIO<span>CONTENT MANAGER</span></span>
        </Link>
        <div className="admin-workspace">
          <div className="workspace-avatar">P</div>
          <div><strong>XOXO Studio</strong><span>Workspace</span></div>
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
          <div className="admin-user-avatar">SO</div>
          <div className="sidebar-user"><strong>Studio Owner</strong><span>Administrator</span></div>
          <button type="button" className="icon-button sidebar-more" aria-label="Account options"><Icon name="dots" /></button>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div className="admin-breadcrumb"><span>Studio</span><Icon name="chevron" size={14} /><strong>{section}</strong></div>
          <div className="admin-top-actions">
            {section !== 'Downloader' && (
              <label className="admin-search">
                <Icon name="search" size={17} />
                <input ref={searchInputRef} value={query} onChange={(event) => setQuery(event.target.value)} placeholder={getSearchPlaceholder()} aria-label={getSearchPlaceholder()} />
                <kbd>⌘ K</kbd>
              </label>
            )}
          <Link className="view-site-link" to="/">View site <Icon name="arrow" size={15} /></Link>
            <button type="button" className="admin-profile" onClick={signOut} aria-label={`Sign out ${user.email}`} title={`Sign out ${user.email}`}><span>{user.email.slice(0, 2).toUpperCase()}</span></button>
          </div>
        </header>

        <div className="admin-content">
          {storageError && <div className="storage-warning" role="status">The R2 catalog could not be updated. Check your connection and Google sign-in, then retry.</div>}
          {section === 'Overview' && (
            <Overview albums={albums} channels={channels} models={models} onNavigate={navigate} onUpload={openUpload} onEdit={(item) => openEntityForm('album', item)} isLoading={isLoading} />
          )}
          {section === 'Albums' && (
            <AlbumSection albums={filteredAlbums} onUpload={openUpload} onEdit={(item) => openEntityForm('album', item)} onDelete={(item) => deleteItem('album', item)} isLoading={isLoading} />
          )}
          {section === 'Channels' && (
            <EntitySection title="Channels" description="Organize your work into collections people can follow." noun="channel" items={filteredChannels} onCreate={() => openEntityForm('channel')} onEdit={(item) => openEntityForm('channel', item)} onDelete={(item) => deleteItem('channel', item)} isLoading={isLoading} />
          )}
          {section === 'Models' && (
            <EntitySection title="Models" description="Manage profiles and the people featured in your library." noun="model" items={filteredModels} onCreate={() => openEntityForm('model')} onEdit={(item) => openEntityForm('model', item)} onDelete={(item) => deleteItem('model', item)} isLoading={isLoading} />
          )}
          {section === 'Downloader' && <JoyReactorDownloader albums={albums} models={models} setAlbums={setAlbums} token={token} />}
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
              ? <>
                <label className="form-field"><span>Album name <i>*</i></span><input name="albumName" placeholder="e.g. A little bit of summer" required /></label>
                <div className="upload-metadata-grid">
                  <label className="form-field">
                    <span>nstar name(s)</span>
                    <input name="nstars" list="upload-nstar-options" placeholder="Separate names with commas" />
                    <datalist id="upload-nstar-options">
                      {models.map((model) => <option key={model.id} value={model.name} />)}
                    </datalist>
                  </label>
                  <label className="form-field">
                    <span>Tags</span>
                    <input name="tags" placeholder="e.g. glamour, beach, studio" />
                  </label>
                  <label className="form-field">
                    <span>Channel</span>
                    <select name="channelId" defaultValue="">
                      <option value="">No channel</option>
                      {channels.map((channel) => <option key={channel.id} value={channel.id}>{channel.name}</option>)}
                    </select>
                    {channels.length === 0 && <small className="form-hint">Create a channel first to assign one.</small>}
                  </label>
                </div>
              </>
              : <div className="form-field album-picker">
                <span>Choose album <i>*</i></span>
                <label className="album-picker-search">
                  <Icon name="search" size={16} />
                  <span className="sr-only">Search albums or models</span>
                  <input
                    type="search"
                    value={albumSearchQuery}
                    onChange={(event) => setAlbumSearchQuery(event.target.value)}
                    placeholder="Search albums or models"
                  />
                </label>
                {albums.length === 0
                  ? <div className="album-picker-empty">
                    <p>No albums have been added yet.</p>
                    <button type="button" onClick={() => setUploadMode('new')}>Create an album</button>
                  </div>
                  : filteredUploadAlbums.length === 0
                    ? <div className="album-picker-empty">
                      <p>No albums match “{albumSearchQuery}”.</p>
                      <button type="button" onClick={() => setAlbumSearchQuery('')}>Clear search</button>
                    </div>
                    : <div className="album-picker-carousel">
                      <button
                        type="button"
                        className="album-carousel-control is-previous"
                        aria-label="Previous albums"
                        disabled={!albumCarouselControls.previous}
                        onClick={() => scrollAlbumPicker(-1)}
                      ><Icon name="chevron" size={16} /></button>
                      <div className="album-picker-list" role="radiogroup" aria-label="Choose an album" aria-required="true" ref={albumPickerRef}>
                        {filteredUploadAlbums.map((album) => {
                          const modelNames = Array.isArray(album.nstars) ? album.nstars : []
                          const photoCount = album.photos ?? album.images?.length ?? 0
                          return (
                            <label className={`album-picker-option${selectedAlbum === album.id ? ' is-selected' : ''}`} key={album.id}>
                              <input
                                type="radio"
                                name="selectedAlbum"
                                value={album.id}
                                checked={selectedAlbum === album.id}
                                onChange={(event) => {
                                  setSelectedAlbum(album.id)
                                  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
                                  event.currentTarget.parentElement.scrollIntoView({
                                    behavior: reducedMotion ? 'auto' : 'smooth',
                                    block: 'nearest',
                                    inline: 'center',
                                  })
                                }}
                              />
                              {album.cover
                                ? <AuthenticatedImage className="album-picker-cover" src={album.cover} alt="" />
                                : <span className="album-picker-cover album-picker-placeholder" aria-hidden="true">{String(album.name || '?').charAt(0)}</span>}
                              <span className="album-picker-copy">
                                <strong>{album.name}</strong>
                                <small>{modelNames.length ? modelNames.join(', ') : 'No models'} · {photoCount} photos</small>
                              </span>
                              <span className="album-picker-indicator" aria-hidden="true" />
                            </label>
                          )
                        })}
                      </div>
                      <button
                        type="button"
                        className="album-carousel-control is-next"
                        aria-label="Next albums"
                        disabled={!albumCarouselControls.next}
                        onClick={() => scrollAlbumPicker(1)}
                      ><Icon name="chevron" size={16} /></button>
                    </div>}
              </div>}
            <div className={`dropzone${dragging ? ' is-dragging' : ''}`} onDragOver={(event) => { event.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)} onDrop={(event) => { event.preventDefault(); setDragging(false); handleFiles(event.dataTransfer.files) }}>
              <input type="file" accept="image/*,video/*" multiple aria-label="Choose image or video files" onChange={(event) => { handleFiles(event.target.files); event.target.value = '' }} />
              <span className="dropzone-icon"><Icon name="upload" size={22} /></span>
              <strong>Drop your images here, or <em>browse files</em></strong>
                <span>JPG, PNG, WEBP, GIF or video · Select multiple media files</span>
            </div>
            {selectedFiles.length > 0 && (
              <div className="selected-files">
                <div className="selected-files-heading"><strong>{selectedFiles.length} image{selectedFiles.length === 1 ? '' : 's'} selected</strong><button type="button" disabled={isSaving} onClick={() => { selectedFiles.forEach(({ previewUrl }) => URL.revokeObjectURL(previewUrl)); setSelectedFiles([]) }}>Remove all</button></div>
                {isSaving && uploadProgress && (
                  <div className="upload-progress" role="status" aria-live="polite">
                    <div className="upload-progress-label"><span>Uploading images</span><strong>{uploadProgress.completed} of {uploadProgress.total}</strong></div>
                    <div className="upload-progress-track" aria-hidden="true"><span style={{ width: `${(uploadProgress.completed / uploadProgress.total) * 100}%` }} /></div>
                  </div>
                )}
                <div className="upload-previews">{selectedFiles.map(({ file, previewUrl }, index) => <div className="upload-preview" key={`${file.name}-${index}`}>{file.type.startsWith('video/') ? <video src={previewUrl} muted playsInline /> : <img src={previewUrl} alt="" />}<button type="button" disabled={isSaving} aria-label={`Remove ${file.name}`} onClick={() => { URL.revokeObjectURL(previewUrl); setSelectedFiles((current) => current.filter((_, fileIndex) => fileIndex !== index)) }}><Icon name="close" size={13} /></button></div>)}</div>
              </div>
            )}
            <div className="modal-actions"><button type="button" className="button-secondary" disabled={isSaving} onClick={() => { selectedFiles.forEach(({ previewUrl }) => URL.revokeObjectURL(previewUrl)); setSelectedFiles([]); setUploadProgress(null); setModal(null) }}>Cancel</button><button type="submit" className="button-primary" disabled={isSaving}><Icon name="upload" size={16} /> {isSaving && uploadProgress ? `Uploading ${uploadProgress.completed} of ${uploadProgress.total}…` : `Upload ${selectedFiles.length ? `${selectedFiles.length} image${selectedFiles.length === 1 ? '' : 's'}` : 'images'}`}</button></div>
          </form>
        </Modal>
      )}

      {(modal === 'channel' || modal === 'model') && (
        <Modal title={`${editingItem ? 'Edit' : 'Create'} ${modal}`} description={modal === 'channel' ? 'Set up a collection to group related albums.' : 'Add a new profile to your studio.'} onClose={() => { setModal(null); setEditingItem(null) }}>
          <form className="admin-form" onSubmit={saveEntity}>
            <fieldset className="form-field status-toggle-field">
              <legend>Status</legend>
              <div className="status-toggle" role="radiogroup" aria-label="Status">
                {(modal === 'channel' ? ['Active', 'Paused'] : ['Pending', 'Verified']).map((status) => (
                  <label className="status-toggle-option" key={status}>
                    <input
                      type="radio"
                      name="status"
                      value={status}
                      defaultChecked={status === (editingItem?.status || (modal === 'channel' ? 'Active' : 'Pending'))}
                    />
                    <span>{status}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="form-field"><span>{modal === 'channel' ? 'Channel name' : 'Model name'} <i>*</i></span><input name="name" defaultValue={editingItem?.name || ''} placeholder={modal === 'channel' ? 'e.g. The Sunday Edit' : 'e.g. Maya Chen'} required /></label>
            {modal === 'channel'
              ? <label className="form-field"><span>Category</span><input name="category" defaultValue={editingItem?.category || ''} placeholder="e.g. Lifestyle" /></label>
              : <label className="form-field"><span>Handle</span><input name="handle" defaultValue={editingItem?.handle || ''} placeholder="@username" /></label>}
            <div className="form-field">
              <span>Profile image</span>
              <div className="profile-image-picker">
                {profileImagePreview && (
                  <div className="profile-image-preview">
                    <img src={profileImagePreview} alt="Profile preview" />
                    <button
                      type="button"
                      className="profile-image-clear"
                      aria-label="Remove image"
                      onClick={() => {
                        if (!profileImagePreview.startsWith('http')) URL.revokeObjectURL(profileImagePreview)
                        setProfileImageFile(null)
                        setProfileImagePreview('')
                      }}
                    >
                      <Icon name="close" size={12} />
                    </button>
                  </div>
                )}
                <div className="profile-image-inputs">
                  <label className="profile-image-upload-btn">
                    <Icon name="upload" size={15} />
                    {profileImageFile ? profileImageFile.name : 'Upload image'}
                    <input
                      type="file"
                      accept="image/*"
                      aria-label="Upload profile image"
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (!file) return
                        if (profileImagePreview && !profileImagePreview.startsWith('http')) URL.revokeObjectURL(profileImagePreview)
                        setProfileImageFile(file)
                        setProfileImagePreview(URL.createObjectURL(file))
                        e.target.value = ''
                      }}
                    />
                  </label>
                  <span className="profile-image-or">or</span>
                  <input
                    name="image"
                    type="url"
                    value={profileImageFile ? '' : profileImagePreview}
                    onChange={(e) => {
                      setProfileImageFile(null)
                      setProfileImagePreview(e.target.value)
                    }}
                    placeholder="https://example.com/image.jpg"
                    disabled={!!profileImageFile}
                  />
                </div>
              </div>
            </div>
            <div className="modal-actions"><button type="button" className="button-secondary" onClick={() => { if (profileImagePreview && !profileImagePreview.startsWith('http')) URL.revokeObjectURL(profileImagePreview); setProfileImageFile(null); setProfileImagePreview(''); setModal(null); setEditingItem(null) }}>Cancel</button><button type="submit" className="button-primary">{editingItem ? 'Save changes' : `Create ${modal}`}</button></div>
          </form>
        </Modal>
      )}

      {modal === 'album' && (
        <Modal title="Edit album" description="Update the details for this album." onClose={() => { setModal(null); setEditingItem(null) }}>
          <form className="admin-form" onSubmit={async (event) => {
            event.preventDefault()
            const form = new FormData(event.currentTarget)
            const name = String(form.get('name') || '').trim()
            if (!name) return
            const records = albums.map((album) => album.id === editingItem.id ? { ...album, name, status: String(form.get('status')) } : album)
            try {
              await saveCatalog('albums', records, token)
            } catch (error) {
              console.error('Could not publish album changes to R2.', error)
              setMediaStorageError(true)
              setToast(error.message)
              return
            }
            setAlbums(records)
            setToast('Album updated')
            setModal(null)
            setEditingItem(null)
          }}>
            <label className="form-field"><span>Album name <i>*</i></span><input name="name" defaultValue={editingItem?.name || ''} required /></label>
            <label className="form-field"><span>Status</span><select name="status" defaultValue={editingItem?.status || 'Published'}><option>Published</option><option>Draft</option></select></label>
            <div className="modal-actions"><button type="button" className="button-secondary" onClick={() => setModal(null)}>Cancel</button><button type="submit" className="button-primary">Save changes</button></div>
          </form>
        </Modal>
      )}

      {toast && <div className="admin-toast" role="status"><span><Icon name="check" size={16} /></span>{toast}</div>}
    </div>
  )
}

function Overview({ albums, channels, models, onNavigate, onUpload, onEdit, isLoading }) {
  const publishedCount = albums.filter((album) => album.status === 'Published').length
  const photoCount = albums.reduce((total, album) => total + album.photos, 0)
  return (
    <>
      <div className="page-heading overview-heading">
        <div><div className="eyebrow"><span className="live-dot" /> YOUR STUDIO, AT A GLANCE</div><h1>Welcome back<span>.</span></h1><p>Everything you need to keep your library looking its best.</p></div>
        <button type="button" className="button-primary" onClick={onUpload}><Icon name="plus" size={17} /> Upload media</button>
      </div>
      <div className="stats-grid">
        {isLoading
          ? Array.from({ length: 4 }).map((_, i) => <div key={i} className="stat-card skeleton-card"><div className="sk sk-icon" /><div className="sk sk-label" /><div className="sk sk-value" /><div className="sk sk-note" /></div>)
          : <>
            <StatCard icon="image" label="Total photos" value={formatCount(photoCount)} trend={`${albums.length} albums`} note="in your library" tone="pink" />
            <StatCard icon="grid" label="Albums" value={formatCount(albums.length)} trend={`${publishedCount} live`} note="published albums" tone="purple" />
            <StatCard icon="users" label="Channels" value={formatCount(channels.length)} trend="All systems go" note="your collections" tone="blue" />
            <StatCard icon="user" label="Models" value={formatCount(models.length)} trend={`${models.filter((model) => model.status === 'Verified').length} verified`} note="in your roster" tone="green" />
          </>}
      </div>
      <section className="recent-section">
        <div className="section-heading"><div><span className="eyebrow">FRESH FROM YOUR LIBRARY</span><h2>Recently updated</h2></div><button type="button" className="text-link" onClick={() => onNavigate('Albums')}>All albums <Icon name="arrow" size={14} /></button></div>
        <div className="recent-grid">
          {isLoading
            ? Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="recent-card skeleton-card">
                <div className="sk sk-cover" />
                <div className="recent-card-info" style={{ display: 'flex', alignItems: 'flex-end', gap: 10, padding: '14px 16px 15px' }}>
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div className="sk" style={{ width: '60%', height: 13, borderRadius: 5 }} />
                    <div className="sk" style={{ width: '40%', height: 10, borderRadius: 5 }} />
                  </div>
                  <div className="sk" style={{ width: 60, height: 28, borderRadius: 999 }} />
                </div>
              </div>
            ))
            : albums.slice(0, 3).map((album) => (
              <button type="button" className="recent-card" key={album.id} onClick={() => onEdit(album)}>
                <div className="recent-card-image">
                  {album.cover
                    ? <AuthenticatedImage src={album.cover} alt="" />
                    : <span className="card-placeholder" aria-label={album.name}>{album.name.charAt(0)}</span>}
                  <span className={`status-pill ${album.status === 'Draft' ? 'status-draft' : 'status-published'}`}>
                    {album.status}
                  </span>
                </div>
                <div className="recent-card-info">
                  <div>
                    <strong>{album.name}</strong>
                    <span>{album.photos} photos <i aria-hidden="true">·</i> {album.date}</span>
                  </div>
                  <span className="recent-card-arrow" aria-hidden="true"><Icon name="arrow" size={15} /></span>
                </div>
              </button>
            ))}
        </div>
      </section>
      <div className="overview-footer"><span><Icon name="clock" size={15} /> Your studio is up to date</span><button type="button" onClick={() => onNavigate('Channels')}>Manage your channels <Icon name="arrow" size={14} /></button></div>
    </>
  )
}

function StatCard({ icon, label, value, trend, note, tone }) {
  return <article className="stat-card"><div className={`stat-icon stat-${tone}`}><Icon name={icon} size={19} /></div><span className="stat-label">{label}</span><div className="stat-value">{value}</div><div className="stat-note"><span>{trend}</span>{note}</div></article>
}

function AlbumCard({ album, index, onEdit, onDelete }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)

  useEffect(() => {
    if (!menuOpen) return undefined
    function handleClickOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [menuOpen])

  return (
    <article className="album-card" style={{ '--card-index': index }}>
      <div className="album-cover">
        {album.cover
          ? <AuthenticatedImage src={album.cover} alt="" />
          : <span className="card-placeholder" aria-label={album.name}>{album.name.charAt(0)}</span>}
        <span className={`status-pill ${album.status === 'Draft' ? 'status-draft' : 'status-published'}`}>{album.status}</span>
        <button type="button" className="album-menu" aria-label={`Edit ${album.name}`} onClick={() => onEdit(album)}><Icon name="dots" /></button>
        <div className="album-cover-bottom">
          <span>{String(album.photos).padStart(2, '0')} <small>PHOTOS</small></span>
          <button type="button" onClick={() => onEdit(album)} aria-label={`Open ${album.name}`}><Icon name="arrow" size={17} /></button>
        </div>
      </div>
      <div className="album-card-info">
        <div>
          <h3>{album.name}</h3>
          <span><Icon name="clock" size={13} /> {album.date}</span>
        </div>
        <div className="album-card-menu" ref={menuRef}>
          <button
            type="button"
            className={`row-delete${menuOpen ? ' is-active' : ''}`}
            aria-label={`Options for ${album.name}`}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            onClick={() => setMenuOpen((o) => !o)}
          >
            <Icon name="dots" />
          </button>
          {menuOpen && (
            <div className="album-card-dropdown" role="menu">
              <button
                type="button"
                role="menuitem"
                className="album-card-dropdown-item album-card-dropdown-delete"
                onClick={() => { setMenuOpen(false); onDelete(album) }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6l-1 14H6L5 6" />
                  <path d="M10 11v6M14 11v6" />
                  <path d="M9 6V4h6v2" />
                </svg>
                Delete album
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  )
}

function AlbumSection({ albums, onUpload, onEdit, onDelete, isLoading }) {
  return (
    <>
      <div className="page-heading">
        <div><div className="eyebrow">YOUR COLLECTIONS</div><h1>Albums<span>.</span></h1><p>Curate your images into collections worth coming back to.</p></div>
        <button type="button" className="button-primary" onClick={onUpload}><Icon name="plus" size={17} /> New album</button>
      </div>
      <div className="collection-toolbar"><div className="result-count">{isLoading ? <span className="sk" style={{ width: 60, height: 12, borderRadius: 5, display: 'inline-block' }} /> : `${albums.length} ${albums.length === 1 ? 'album' : 'albums'}`}</div><span className="sort-select">Recently updated <span>⌄</span></span></div>
      {isLoading
        ? <div className="album-grid">{Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="album-card skeleton-card" style={{ '--card-index': i }}>
            <div className="sk sk-cover" style={{ borderRadius: '10px 10px 0 0' }} />
            <div style={{ padding: '9px 2px 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
                <div className="sk" style={{ width: '55%', height: 11, borderRadius: 4 }} />
                <div className="sk" style={{ width: '35%', height: 9, borderRadius: 4 }} />
              </div>
              <div className="sk" style={{ width: 28, height: 28, borderRadius: 6, flexShrink: 0 }} />
            </div>
          </div>
        ))}</div>
        : albums.length === 0
          ? <EmptyState title="No albums found" description="Try a different search or create a new album." action={onUpload} />
          : <div className="album-grid">{albums.map((album, index) => <AlbumCard key={album.id} album={album} index={index} onEdit={onEdit} onDelete={onDelete} />)}</div>}
    </>
  )
}

function EntitySection({ title, description, noun, items, onCreate, onEdit, onDelete, isLoading }) {
  const isChannel = noun === 'channel'
  return (
    <>
      <div className="page-heading">
        <div><div className="eyebrow">{isChannel ? 'CURATE YOUR COLLECTIONS' : 'THE PEOPLE BEHIND THE STORIES'}</div><h1>{title}<span>.</span></h1><p>{description}</p></div>
        <button type="button" className="button-primary" onClick={onCreate}><Icon name="plus" size={17} /> Add {noun}</button>
      </div>
      <div className="collection-toolbar"><div className="result-count">{isLoading ? <span className="sk" style={{ width: 60, height: 12, borderRadius: 5, display: 'inline-block' }} /> : `${items.length} ${items.length === 1 ? noun : `${noun}s`}`}</div><span className="sort-select">Recently added <span>⌄</span></span></div>
      {isLoading
        ? <div className="entity-table-wrap"><table className="entity-table"><thead><tr><th>{isChannel ? 'CHANNEL' : 'MODEL'}</th><th>{isChannel ? 'CATEGORY' : 'HANDLE'}</th><th>ALBUMS</th><th>STATUS</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>{Array.from({ length: 5 }).map((_, i) => (
          <tr key={i} className="skeleton-row">
            <td><div className="entity-name"><div className="sk" style={{ width: 34, height: 34, borderRadius: '50%', flexShrink: 0 }} /><div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}><div className="sk" style={{ width: 100, height: 11, borderRadius: 4 }} /><div className="sk" style={{ width: 70, height: 9, borderRadius: 4 }} /></div></div></td>
            <td><div className="sk" style={{ width: 60, height: 10, borderRadius: 4 }} /></td>
            <td><div className="sk" style={{ width: 30, height: 10, borderRadius: 4 }} /></td>
            <td><div className="sk" style={{ width: 55, height: 20, borderRadius: 999 }} /></td>
            <td><div className="sk" style={{ width: 50, height: 26, borderRadius: 6 }} /></td>
          </tr>
        ))}</tbody></table></div>
        : items.length === 0
          ? <EmptyState title={`No ${noun}s found`} description="Try a different search or add a new profile." action={onCreate} />
          : <div className="entity-table-wrap"><table className="entity-table"><thead><tr><th>{isChannel ? 'CHANNEL' : 'MODEL'}</th><th>{isChannel ? 'CATEGORY' : 'HANDLE'}</th><th>ALBUMS</th><th>STATUS</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>{items.map((item) => <tr key={item.id}><td><div className="entity-name"><AuthenticatedImage src={item.image} alt="" /><div><strong>{item.name}</strong><span>Added to your studio</span></div></div></td><td><span className="entity-meta">{isChannel ? item.category : item.handle}</span></td><td><span className="entity-albums">{String(item.albums).padStart(2, '0')} <small>albums</small></span></td><td><span className={`entity-status ${item.status === 'Active' || item.status === 'Verified' ? 'is-good' : 'is-pending'}`}><i />{item.status}</span></td><td><div className="entity-actions"><button type="button" onClick={() => onEdit(item)}>Edit</button><button type="button" aria-label={`Delete ${item.name}`} onClick={() => onDelete(item)}><Icon name="dots" /></button></div></td></tr>)}</tbody></table></div>}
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
        <div className="modal-heading"><div><span className="eyebrow">n PICS STUDIO</span><h2 id="modal-title">{title}</h2><p>{description}</p></div><button type="button" className="icon-button" aria-label="Close dialog" onClick={onClose}><Icon name="close" /></button></div>
        {children}
      </section>
    </div>
  )
}
