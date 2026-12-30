import { useMemo, useState } from 'react'
import { deleteMediaObject, saveCatalog } from '../services/media'
import './JoyReactorDownloader.css'

const defaultFilters = {
  minWidth: '',
  maxWidth: '',
  minHeight: '',
  maxHeight: '',
  minSize: '',
  maxSize: '',
  sizeUnit: 'KB',
}

// Use the current site in production and Vite's /api proxy in development.
// A separate API origin can still be supplied for split deployments.
const scannerApiOrigin = (
  import.meta.env.VITE_JOYREACTOR_API_ORIGIN ||
  (import.meta.env.DEV ? '' : 'http://localhost:8787')
).replace(/\/+$/, '')

function scannerApiUrl(path) {
  return `${scannerApiOrigin}${path}`
}

async function readApiJson(response) {
  const contentType = response.headers.get('content-type') || ''
  if (!contentType.toLowerCase().includes('json')) {
    const body = await response.text()
    if (response.status === 502) {
      throw new Error(
        'Hostinger could not reach the downloader Node app (HTTP 502). Check Runtime logs and redeploy; the app may have exited or timed out.',
      )
    }
    if (contentType.toLowerCase().includes('text/html') || /^\s*<(?:!doctype|html)\b/i.test(body)) {
      throw new Error(
        'The downloader API is not configured on this host. It returned the site page instead of API data; deploy the Node API and route its /api endpoints here.',
      )
    }
    throw new Error(`The downloader API returned an unexpected response (HTTP ${response.status}).`)
  }

  try {
    return await response.json()
  } catch {
    throw new Error('The downloader API returned invalid JSON.')
  }
}

function readSavedList(key) {
  try {
    const items = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(items) ? items.filter((item) => typeof item === 'string') : []
  } catch (error) {
    console.error(`Could not restore ${key} from local storage.`, error)
    return []
  }
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return 'Size unavailable'
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 1024 * 100 ? 1 : 0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function previewUrl(imageUrl) {
  try {
    return `${scannerApiUrl('/api/preview')}?${new URLSearchParams({ url: imageUrl })}`
  } catch {
    return ''
  }
}

function canonicalImageUrl(rawUrl) {
  try {
    const url = new URL(rawUrl)
    url.pathname = url.pathname.replace('/pics/post/full/', '/pics/post/')
    url.search = ''
    url.hash = ''
    return url.toString()
  } catch {
    return rawUrl
  }
}

function imageIdentity(image) {
  let name = image.name || ''
  try {
    name = decodeURIComponent(name)
  } catch {
    // Keep the original filename when it contains malformed escape sequences.
  }
  return `${canonicalImageUrl(image.url)}|${name}`
}

function parseNames(value) {
  return [...new Set(String(value || '').split(',').map((item) => item.trim()).filter(Boolean))]
}

export default function JoyReactorDownloader({ albums, models, setAlbums, token }) {
  const [url, setUrl] = useState('https://joyreactor.com/')
  const [startPage, setStartPage] = useState(1)
  const [endPage, setEndPage] = useState(3)
  const [images, setImages] = useState([])
  const [selected, setSelected] = useState(new Set())
  const [previews, setPreviews] = useState(new Set())
  const [status, setStatus] = useState('')
  const [statusType, setStatusType] = useState('info')
  const [loading, setLoading] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [savedUrls, setSavedUrls] = useState(() => readSavedList('joyreactor-saved-urls'))
  const [history, setHistory] = useState(() => readSavedList('joyreactor-url-history'))
  const [removeDuplicates, setRemoveDuplicates] = useState(true)
  const [filters, setFilters] = useState(defaultFilters)
  const [albumMode, setAlbumMode] = useState('new')
  const [newAlbumName, setNewAlbumName] = useState('')
  const [nstars, setnstars] = useState('')
  const [tags, setTags] = useState('')
  const [selectedAlbumId, setSelectedAlbumId] = useState('')
  const [importing, setImporting] = useState(false)
  const [importProgress, setImportProgress] = useState(null)
  const activeAlbumId = albums.some((album) => String(album.id) === selectedAlbumId)
    ? selectedAlbumId
    : String(albums[0]?.id || '')

  const filteredImages = useMemo(() => images.filter((image) => {
    const minWidth = Number(filters.minWidth)
    const maxWidth = Number(filters.maxWidth)
    const minHeight = Number(filters.minHeight)
    const maxHeight = Number(filters.maxHeight)
    const minSize = Number(filters.minSize)
    const maxSize = Number(filters.maxSize)
    const multiplier = filters.sizeUnit === 'MB' ? 1024 * 1024 : 1024

    if (filters.minWidth && (!image.width || image.width < minWidth)) return false
    if (filters.maxWidth && (!image.width || image.width > maxWidth)) return false
    if (filters.minHeight && (!image.height || image.height < minHeight)) return false
    if (filters.maxHeight && (!image.height || image.height > maxHeight)) return false
    if (filters.minSize && (!image.bytes || image.bytes < minSize * multiplier)) return false
    if (filters.maxSize && (!image.bytes || image.bytes > maxSize * multiplier)) return false
    return true
  }), [filters, images])

  const displayImages = useMemo(() => {
    if (!removeDuplicates) return filteredImages
    const seen = new Set()
    return filteredImages.filter((image) => {
      const identity = imageIdentity(image)
      if (seen.has(identity)) return false
      seen.add(identity)
      return true
    })
  }, [filteredImages, removeDuplicates])

  const selectedCount = useMemo(
    () => displayImages.filter((image) => selected.has(image.url)).length,
    [displayImages, selected],
  )
  const allVisibleSelected = displayImages.length > 0
    && displayImages.every((image) => selected.has(image.url))
  const selectedImageLabel = `${selectedCount} image${selectedCount === 1 ? '' : 's'}`

  function updateFilter(key, value) {
    setFilters((current) => ({ ...current, [key]: value }))
  }

  function persistList(key, items, setItems, successMessage) {
    try {
      localStorage.setItem(key, JSON.stringify(items))
      setItems(items)
      if (successMessage) {
        setStatus(successMessage)
        setStatusType('success')
      }
    } catch (error) {
      console.error(`Could not save ${key} to local storage.`, error)
      setStatus('Could not save this URL in this browser.')
      setStatusType('error')
    }
  }

  async function scan() {
    if (!url.trim()) {
      setStatus('Enter a JoyReactor URL to scan.')
      setStatusType('error')
      return
    }
    if (startPage < 1 || endPage < startPage || endPage > 50) {
      setStatus('Choose a page range from 1 to 50, with the end page after the start page.')
      setStatusType('error')
      return
    }

    setLoading(true)
    setStatus('Scanning pages…')
    setStatusType('info')
    setImages([])
    setSelected(new Set())
    setPreviews(new Set())
    try {
      const response = await fetch(scannerApiUrl('/api/scan'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, startPage, endPage }),
      })
      const data = await readApiJson(response)
      if (!response.ok) throw new Error(data.error || 'Scan failed')

      const scannedImages = Array.isArray(data.images) ? data.images : []
      setImages(scannedImages)
      setSelected(new Set(scannedImages.map((image) => image.url)))
      setStatus(`Found ${scannedImages.length} unique images`)
      setStatusType('success')

      const nextHistory = [url, ...history.filter((item) => item !== url)].slice(0, 12)
      persistList('joyreactor-url-history', nextHistory, setHistory)
    } catch (error) {
      setStatus(error instanceof TypeError
        ? 'Start the local scanner with: npm --prefix site run dev:api'
        : (error.message || 'Could not scan this JoyReactor page.'))
      setStatusType('error')
    } finally {
      setLoading(false)
    }
  }

  async function download() {
    if (!selectedCount || downloading) return
    const selectedUrls = displayImages.filter((image) => selected.has(image.url)).map((image) => image.url)
    if (selectedUrls.length > 500) {
      setStatus('A ZIP can contain up to 500 images. Apply filters or select fewer images.')
      setStatusType('error')
      return
    }
    setDownloading(true)
    setStatus(`Preparing ${selectedCount} images…`)
    setStatusType('info')
    try {
      const response = await fetch(scannerApiUrl('/api/download'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ urls: selectedUrls }),
      })
      if (!response.ok) {
        const data = await readApiJson(response)
        throw new Error(data.error || 'Download failed')
      }

      const blob = await response.blob()
      const downloadUrl = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = downloadUrl
      anchor.download = 'joyreactor-images.zip'
      anchor.click()
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000)
      setStatus(`Downloaded ${selectedCount} images`)
      setStatusType('success')
    } catch (error) {
      setStatus(error.message || 'Could not download the selected images.')
      setStatusType('error')
    } finally {
      setDownloading(false)
    }
  }

  async function importSelected() {
    if (!selectedCount || importing) return
    const selectedImages = displayImages.filter((image) => selected.has(image.url))
    const imageLabel = `${selectedImages.length} image${selectedImages.length === 1 ? '' : 's'}`
    if (albumMode === 'new' && !newAlbumName.trim()) {
      setStatus('Enter a name for the new album.')
      setStatusType('error')
      return
    }
    const targetAlbum = albumMode === 'existing'
      ? albums.find((album) => String(album.id) === activeAlbumId)
      : null
    if (albumMode === 'existing' && !targetAlbum) {
      setStatus('Choose an existing album first.')
      setStatusType('error')
      return
    }

    const albumId = targetAlbum?.id || `a-${crypto.randomUUID()}`
    let importedAssets = []
    setImporting(true)
    setImportProgress({ completed: 0, total: selectedImages.length })
    setStatus(`Importing 0 of ${selectedImages.length} images on the server…`)
    setStatusType('info')
    try {
      for (const [index, image] of selectedImages.entries()) {
        const response = await fetch(scannerApiUrl('/api/import'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ albumId, urls: [image.url] }),
        })
        const data = await readApiJson(response)
        if (!response.ok) throw new Error(data.error || `Import failed for image ${index + 1}`)
        const assets = Array.isArray(data.assets) ? data.assets : []
        if (assets.length !== 1) throw new Error(`The server did not return image ${index + 1}`)
        importedAssets.push(assets[0])
        const completed = index + 1
        setImportProgress({ completed, total: selectedImages.length })
        setStatus(`Importing ${completed} of ${selectedImages.length} images on the server…`)
      }

      const importedImages = importedAssets.map((asset) => ({
        id: asset.key,
        key: asset.key,
        thumb: asset.url,
        url: asset.url,
        sourceUrl: asset.sourceUrl,
        name: asset.name,
      }))
      const records = targetAlbum
        ? albums.map((album) => album.id === targetAlbum.id
          ? {
              ...album,
              photos: Number(album.photos || album.images?.length || 0) + importedImages.length,
              images: [...(album.images || []), ...importedImages],
              imageAssetIds: [...(album.imageAssetIds || []), ...importedAssets.map(({ key }) => key)],
              cover: album.cover || importedImages[0].url,
              date: 'Just now',
            }
          : album)
        : [{
            id: albumId,
            name: newAlbumName.trim(),
            cover: importedImages[0].url,
            images: importedImages,
            imageAssetId: importedAssets[0].key,
            imageAssetIds: importedAssets.map(({ key }) => key),
            photos: importedImages.length,
            nstars: parseNames(nstars),
            tags: parseNames(tags),
            channelId: '',
            channelName: '',
            status: 'Published',
            date: 'Just now',
          }, ...albums]

      await saveCatalog('albums', records, token)
      setAlbums(records)
      setStatus(targetAlbum
        ? `${importedImages.length} image${importedImages.length === 1 ? '' : 's'} added to ${targetAlbum.name}`
        : `${newAlbumName.trim()} created with ${imageLabel}`)
      setStatusType('success')
    } catch (error) {
      await Promise.all(importedAssets.map(({ key }) => deleteMediaObject(key, token).catch((cleanupError) => {
        console.error(`Could not clean up imported image ${key}.`, cleanupError)
      })))
      console.error('Could not import JoyReactor images into the album.', error)
      setStatus(error.message || 'Could not add the selected images to your library.')
      setStatusType('error')
    } finally {
      setImporting(false)
      setImportProgress(null)
    }
  }

  function toggleImage(imageUrl) {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(imageUrl)) next.delete(imageUrl)
      else next.add(imageUrl)
      return next
    })
  }

  function togglePreview(imageUrl) {
    setPreviews((current) => {
      const next = new Set(current)
      if (next.has(imageUrl)) next.delete(imageUrl)
      else next.add(imageUrl)
      return next
    })
  }

  function toggleAllVisible() {
    setSelected((current) => {
      const next = new Set(current)
      if (allVisibleSelected) {
        displayImages.forEach((image) => next.delete(image.url))
      } else {
        displayImages.forEach((image) => next.add(image.url))
      }
      return next
    })
  }

  function saveCurrentUrl() {
    if (!url.trim()) {
      setStatus('Enter a URL before saving it.')
      setStatusType('error')
      return
    }
    const next = [url, ...savedUrls.filter((item) => item !== url)].slice(0, 20)
    persistList('joyreactor-saved-urls', next, setSavedUrls, 'URL saved in this browser.')
  }

  function removeSavedUrl(item) {
    const next = savedUrls.filter((saved) => saved !== item)
    persistList('joyreactor-saved-urls', next, setSavedUrls)
  }

  return (
    <section className="reactor-downloader">
      <div className="page-heading reactor-downloader-heading">
        <div>
          <div className="eyebrow">TOOLS / JOYREACTOR</div>
          <h1>Bulk image downloader<span>.</span></h1>
          <p>Scan pages, select images, then download a ZIP or add them to an album. The server fetches image data.</p>
        </div>
        <span className={`reactor-status is-${statusType}`} role="status">{status || 'Ready to scan'}</span>
      </div>

      <form className="reactor-scan-panel" onSubmit={(event) => { event.preventDefault(); scan() }}>
        <label className="reactor-url-field">
          <span>JoyReactor URL</span>
          <input
            type="url"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://joyreactor.cc/tag/example"
            required
          />
        </label>
        <label>
          <span>From page</span>
          <input type="number" min="1" max="50" value={startPage} onChange={(event) => setStartPage(Number(event.target.value))} />
        </label>
        <label>
          <span>To page</span>
          <input type="number" min="1" max="50" value={endPage} onChange={(event) => setEndPage(Number(event.target.value))} />
        </label>
        <button className="reactor-primary" type="submit" disabled={loading || downloading || importing}>
          {loading ? 'Scanning…' : 'Scan pages'}
        </button>
      </form>

      <section className="reactor-url-library" aria-label="Saved URLs and scan history">
        <div className="reactor-url-actions">
          <button type="button" onClick={saveCurrentUrl}>Save current URL</button>
          <label>
            <span>Recent</span>
            <select value="" onChange={(event) => { if (event.target.value) setUrl(event.target.value) }}>
              <option value="">Choose recent URL</option>
              {history.map((item) => <option value={item} key={item}>{item}</option>)}
            </select>
          </label>
        </div>
        {savedUrls.length > 0 && (
          <div className="reactor-saved-list">
            {savedUrls.map((item) => (
              <div className="reactor-saved-item" key={item}>
                <button type="button" onClick={() => setUrl(item)} title={item}>{item}</button>
                <button type="button" className="reactor-remove-url" onClick={() => removeSavedUrl(item)} aria-label={`Remove ${item}`}>×</button>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="reactor-toolbar">
        <strong>{images.length} found</strong>
        <div className="reactor-toolbar-actions">
          <button type="button" onClick={() => setSelected(new Set(displayImages.map((image) => image.url)))}>Select all</button>
          <button type="button" onClick={() => setSelected(new Set())}>Clear</button>
          <label className="reactor-duplicate-toggle">
            <input type="checkbox" checked={removeDuplicates} onChange={(event) => setRemoveDuplicates(event.target.checked)} />
            Remove duplicates
          </label>
          <button className="reactor-download-button" type="button" onClick={download} disabled={!selectedCount || downloading || importing}>
            {downloading ? 'Packaging…' : `Download ZIP (${selectedCount})`}
          </button>
        </div>
      </div>

      <section className="reactor-filters" aria-label="Image filters">
        <div className="reactor-filter-heading">
          <strong>Filters</strong>
          <button type="button" onClick={() => setFilters(defaultFilters)}>Reset</button>
        </div>
        <div className="reactor-filter-grid">
          <label><span>Min width</span><input type="number" min="0" value={filters.minWidth} onChange={(event) => updateFilter('minWidth', event.target.value)} /></label>
          <label><span>Max width</span><input type="number" min="0" value={filters.maxWidth} onChange={(event) => updateFilter('maxWidth', event.target.value)} /></label>
          <label><span>Min height</span><input type="number" min="0" value={filters.minHeight} onChange={(event) => updateFilter('minHeight', event.target.value)} /></label>
          <label><span>Max height</span><input type="number" min="0" value={filters.maxHeight} onChange={(event) => updateFilter('maxHeight', event.target.value)} /></label>
          <label><span>Min file size</span><input type="number" min="0" value={filters.minSize} onChange={(event) => updateFilter('minSize', event.target.value)} /></label>
          <label><span>Max file size</span><input type="number" min="0" value={filters.maxSize} onChange={(event) => updateFilter('maxSize', event.target.value)} /></label>
          <label><span>Size unit</span><select value={filters.sizeUnit} onChange={(event) => updateFilter('sizeUnit', event.target.value)}><option>KB</option><option>MB</option></select></label>
        </div>
        <small>{displayImages.length} of {images.length} images match</small>
      </section>

      {displayImages.length > 0 ? (
        <>
          <div className="reactor-selection-summary">
            <button type="button" className={allVisibleSelected ? 'is-selected' : ''} onClick={toggleAllVisible} aria-pressed={allVisibleSelected}>
              <span className="reactor-selection-check">{allVisibleSelected ? '✓' : ''}</span>
              {allVisibleSelected ? 'Deselect all visible' : 'Select all visible'}
            </button>
            <span>{selectedCount} selected</span>
          </div>
          <section className="reactor-import-panel" aria-label="Add selected images to an album">
            <div className="reactor-import-heading">
              <div><strong>Add selected images to your library</strong><span>Images are fetched and stored by the server.</span></div>
              <span>{selectedCount} selected</span>
            </div>
            <div className="reactor-import-mode" role="tablist" aria-label="Album destination">
              <button type="button" role="tab" aria-selected={albumMode === 'new'} className={albumMode === 'new' ? 'is-active' : ''} onClick={() => setAlbumMode('new')}>Create an album</button>
              <button type="button" role="tab" aria-selected={albumMode === 'existing'} className={albumMode === 'existing' ? 'is-active' : ''} onClick={() => setAlbumMode('existing')}>Add to an album</button>
            </div>
            {albumMode === 'new'
              ? <div className="reactor-album-fields">
                <label><span>Album name <i>*</i></span><input value={newAlbumName} onChange={(event) => setNewAlbumName(event.target.value)} placeholder="e.g. JoyReactor favorites" /></label>
                <label><span>Model name(s)</span><input value={nstars} onChange={(event) => setnstars(event.target.value)} list="reactor-model-options" placeholder="Separate names with commas" /><datalist id="reactor-model-options">{models.map((model) => <option key={model.id} value={model.name} />)}</datalist></label>
                <label><span>Tags</span><input value={tags} onChange={(event) => setTags(event.target.value)} placeholder="Separate tags with commas" /></label>
              </div>
              : albums.length > 0
                ? <label className="reactor-existing-album"><span>Choose album <i>*</i></span><select value={activeAlbumId} onChange={(event) => setSelectedAlbumId(event.target.value)}>{albums.map((album) => <option key={album.id} value={album.id}>{album.name}</option>)}</select></label>
                : <p className="reactor-no-albums">No albums yet. Create an album to import these images.</p>}
            <button className="reactor-import-button" type="button" onClick={importSelected} disabled={!selectedCount || importing || (albumMode === 'existing' && albums.length === 0)}>
              {importing
                ? `Importing ${importProgress?.completed || 0} of ${importProgress?.total || selectedCount}…`
                : albumMode === 'new'
                  ? `Create album with ${selectedImageLabel}`
                  : `Add ${selectedImageLabel} to album`}
            </button>
            {importing && importProgress && (
              <div className="reactor-import-progress" role="status" aria-live="polite">
                <div><span>Import progress</span><strong>{importProgress.completed} / {importProgress.total}</strong></div>
                <span className="reactor-import-progress-track" aria-hidden="true"><i style={{ width: `${(importProgress.completed / importProgress.total) * 100}%` }} /></span>
              </div>
            )}
          </section>
          <div className="reactor-image-grid">
            {displayImages.map((image) => (
              <article className={`reactor-image-card${selected.has(image.url) ? ' is-selected' : ''}`} key={image.url}>
                <button
                  type="button"
                  className="reactor-image-button"
                  onClick={() => toggleImage(image.url)}
                  aria-label={`${selected.has(image.url) ? 'Deselect' : 'Select'} ${image.name}`}
                  aria-pressed={selected.has(image.url)}
                >
                  {previews.has(image.url) ? <img
                    src={previewUrl(image.url)}
                    alt={image.name}
                    loading="lazy"
                    onLoad={(event) => {
                      const { naturalWidth: width, naturalHeight: height } = event.currentTarget
                      if (width && height) {
                        setImages((current) => current.map((item) => (
                          item.url === image.url ? { ...item, width, height } : item
                        )))
                      }
                    }}
                    onError={() => {
                      setStatus(`Could not load image preview for ${image.name}.`)
                      setStatusType('error')
                    }}
                  /> : <span className="reactor-image-placeholder">Preview not loaded</span>}
                  <span className="reactor-image-check">{selected.has(image.url) ? '✓' : ''}</span>
                  <span className="reactor-image-meta">{image.width && image.height ? `${image.width} × ${image.height}` : 'Loading dimensions…'}</span>
                </button>
                <div className="reactor-image-info">
                  <strong title={image.name}>{image.name}</strong>
                  <span>{image.width && image.height ? `${image.width} × ${image.height}px` : 'Dimensions loading…'} · {formatBytes(image.bytes)}</span>
                  <button type="button" className="reactor-preview-toggle" onClick={() => togglePreview(image.url)}>
                    {previews.has(image.url) ? 'Hide preview' : 'Load preview'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </>
      ) : (
        <div className="reactor-empty">
          <strong>{images.length > 0 ? 'No images match these filters' : 'Ready when you are'}</strong>
          <p>{images.length > 0 ? 'Adjust or reset the filters to see more results.' : 'Enter a JoyReactor page or tag URL, choose a page range, then scan.'}</p>
          <small>Only download content you have permission to use, and respect the source site’s terms.</small>
        </div>
      )}
    </section>
  )
}
