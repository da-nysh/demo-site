import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useStudioLibrary } from '../contexts/AppContext'
import AuthenticatedImage from '../components/shared/AuthenticatedImage'

export default function Album() {
  const { id } = useParams()
  const [lightboxIndex, setLightboxIndex] = useState(null)
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const stageRef = useRef(null)
  const dragRef = useRef(null)
  const zoomRef = useRef(1)
  const panRef = useRef({ x: 0, y: 0 })
  const { albums, isLoading, loadError, retry } = useStudioLibrary()
  const studioAlbum = albums.find((album) => String(album.id) === String(id))

  const album = studioAlbum ? {
    id,
    title: studioAlbum.name,
    paysite: 'XOXO Studio',
    tags: Array.isArray(studioAlbum.tags) ? studioAlbum.tags : ['studio', 'uploaded'],
    nstars: Array.isArray(studioAlbum.nstars) ? studioAlbum.nstars : [],
    channelName: studioAlbum.channelName || '',
    added: studioAlbum.date,
    views: `${studioAlbum.photos} photos`,
    images: studioAlbum.images?.length
      ? studioAlbum.images
      : [{ id: `${id}-cover`, thumb: studioAlbum.cover, url: studioAlbum.cover }],
  } : null

  const imageCount = album?.images.length || 0
  const updatePan = useCallback((nextPan) => {
    panRef.current = nextPan
    setPan(nextPan)
  }, [])
  const changeZoom = useCallback((nextZoom) => {
    const boundedZoom = Math.max(1, Math.min(3, nextZoom))
    zoomRef.current = boundedZoom
    setZoom(boundedZoom)

    const stage = stageRef.current
    const image = stage?.querySelector('img')
    if (boundedZoom === 1 || !stage || !image) {
      updatePan({ x: 0, y: 0 })
      return
    }

    const maxX = Math.max(0, (image.offsetWidth * boundedZoom - stage.clientWidth) / 2)
    const maxY = Math.max(0, (image.offsetHeight * boundedZoom - stage.clientHeight) / 2)
    updatePan({
      x: Math.max(-maxX, Math.min(maxX, panRef.current.x)),
      y: Math.max(-maxY, Math.min(maxY, panRef.current.y)),
    })
  }, [updatePan])
  const closeLightbox = useCallback(() => {
    dragRef.current = null
    setIsDragging(false)
    setLightboxIndex(null)
  }, [])
  const changeLightboxImage = useCallback((index) => {
    zoomRef.current = 1
    setZoom(1)
    updatePan({ x: 0, y: 0 })
    dragRef.current = null
    setIsDragging(false)
    setLightboxIndex(index)
  }, [updatePan])

  useEffect(() => {
    if (lightboxIndex === null) return undefined

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') closeLightbox()
      if (event.key === 'ArrowLeft' && lightboxIndex > 0) {
        event.preventDefault()
        changeLightboxImage(lightboxIndex - 1)
      }
      if (event.key === 'ArrowRight' && lightboxIndex < imageCount - 1) {
        event.preventDefault()
        changeLightboxImage(lightboxIndex + 1)
      }
      if (event.key === '+' || event.key === '=') {
        event.preventDefault()
        changeZoom(zoomRef.current + 0.25)
      }
      if (event.key === '-') {
        event.preventDefault()
        changeZoom(zoomRef.current - 0.25)
      }
      if (event.key === '0') {
        event.preventDefault()
        changeZoom(1)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [changeLightboxImage, changeZoom, closeLightbox, imageCount, lightboxIndex])

  const handlePointerDown = (event) => {
    if (zoom <= 1 || (event.pointerType === 'mouse' && event.button !== 0)) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      panX: panRef.current.x,
      panY: panRef.current.y,
    }
    setIsDragging(true)
  }

  const handlePointerMove = (event) => {
    const drag = dragRef.current
    const stage = stageRef.current
    if (!drag || drag.pointerId !== event.pointerId || !stage) return

    const image = event.currentTarget
    const maxX = Math.max(0, (image.offsetWidth * zoomRef.current - stage.clientWidth) / 2)
    const maxY = Math.max(0, (image.offsetHeight * zoomRef.current - stage.clientHeight) / 2)
    const nextPan = {
      x: Math.max(-maxX, Math.min(maxX, drag.panX + event.clientX - drag.startX)),
      y: Math.max(-maxY, Math.min(maxY, drag.panY + event.clientY - drag.startY)),
    }
    panRef.current = nextPan
    image.style.transform = `translate(${nextPan.x}px, ${nextPan.y}px) scale(${zoomRef.current})`
  }

  const stopDragging = () => {
    if (dragRef.current) updatePan(panRef.current)
    dragRef.current = null
    setIsDragging(false)
  }

  if (isLoading) {
    return (
      <div className="page page-album"><div className="container">
        <div className="empty-state album-loading-state" role="status" aria-live="polite">
          <div className="loading-spinner" aria-hidden="true" />
          <h1>Loading gallery</h1>
          <p>We’re getting the photos ready for you.</p>
        </div>
      </div></div>
    )
  }

  if (loadError) {
    return <div className="page page-album"><div className="container"><div className="empty-state" role="alert"><h1>Gallery loading failed</h1><p>{loadError}</p><button className="btn-filled" type="button" onClick={retry}>Retry loading</button></div></div></div>
  }

  if (!album) {
    return (
      <div className="page page-album"><div className="container">
        <div className="empty-state"><h1>Album unavailable</h1><p>This gallery does not exist or has not been published.</p><Link className="btn-filled" to="/">Browse galleries</Link></div>
      </div></div>
    )
  }

  const relatedGalleries = []
  const currentImage = lightboxIndex === null ? null : album.images[lightboxIndex]

  return (
    <div className="page page-album">
      <div className="container">

        {/* Breadcrumb */}
        <nav className="breadcrumb" aria-label="breadcrumb">
          <Link to="/">Home</Link>
          <span className="breadcrumb-sep">/</span>
          <span>{album.title}</span>
        </nav>

        {/* Album header */}
        <div className="album-header">
          <h1 className="album-title">{album.title}</h1>
          <div className="album-meta">
            <span className="album-paysite">{album.paysite}</span>
            <span className="album-views">{album.views} views</span>
            <span className="album-added">{album.added}</span>
          </div>
          {(album.nstars.length > 0 || album.channelName) && (
            <div className="album-associations">
              {album.nstars.length > 0 && <span><strong>Featuring</strong> {album.nstars.join(', ')}</span>}
              {album.channelName && <span><strong>Channel</strong> {album.channelName}</span>}
            </div>
          )}
          {album.tags.length > 0 && (
            <div className="album-tags">
              {album.tags.map(tag => (
                <Link key={tag} to={`/tag/${tag}`} className="tag-chip">{tag}</Link>
              ))}
            </div>
          )}
        </div>

        {/* Image grid */}
        <div className="album-grid album-photo-grid">
          {album.images.map((img, index) => (
            <button
              key={img.id}
              className="album-thumb"
              type="button"
              aria-label={`Open photo ${index + 1}`}
              onClick={() => changeLightboxImage(index)}
            >
              <AuthenticatedImage src={img.thumb} alt={`Photo ${img.id}`} loading="lazy" />
            </button>
          ))}
        </div>

        {/* Lightbox */}
        {currentImage && (
          <div
            className="lightbox"
            role="dialog"
            aria-modal="true"
            aria-label="Photo viewer"
            onClick={(event) => {
              if (event.target === event.currentTarget) closeLightbox()
            }}
          >
            <button className="lightbox-close" type="button" aria-label="Close photo viewer" onClick={closeLightbox}>✕</button>
            <button
              className="lightbox-nav lightbox-previous"
              type="button"
              aria-label="Previous photo"
              disabled={lightboxIndex === 0}
              onClick={() => changeLightboxImage(lightboxIndex - 1)}
            >‹</button>
            <div
              ref={stageRef}
              className={`lightbox-stage${zoom > 1 ? ' lightbox-stage--zoomed' : ''}`}
            >
              <AuthenticatedImage
                className={`lightbox-image${zoom > 1 ? ' lightbox-image--zoomed' : ''}${isDragging ? ' lightbox-image--dragging' : ''}`}
                src={currentImage.url}
                alt={`Photo ${lightboxIndex + 1} of ${album.images.length}`}
                controls
                draggable={false}
                style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={stopDragging}
                onPointerCancel={stopDragging}
                onLostPointerCapture={stopDragging}
                onDragStart={(event) => event.preventDefault()}
              />
            </div>
            <button
              className="lightbox-nav lightbox-next"
              type="button"
              aria-label="Next photo"
              disabled={lightboxIndex === album.images.length - 1}
              onClick={() => changeLightboxImage(lightboxIndex + 1)}
            >›</button>
            <div className="lightbox-toolbar" aria-label="Photo controls">
              <button
                className="lightbox-control"
                type="button"
                aria-label="Zoom out"
                title="Zoom out (−)"
                disabled={zoom <= 1}
                onClick={() => changeZoom(zoomRef.current - 0.25)}
              >−</button>
              <button
                className="lightbox-zoom-level"
                type="button"
                aria-label="Reset zoom"
                title="Reset zoom (0)"
                onClick={() => changeZoom(1)}
              >{Math.round(zoom * 100)}%</button>
              <button
                className="lightbox-control"
                type="button"
                aria-label="Zoom in"
                title="Zoom in (+)"
                disabled={zoom >= 3}
                onClick={() => changeZoom(zoomRef.current + 0.25)}
              >+</button>
              <span className="lightbox-counter" aria-live="polite">
                {lightboxIndex + 1} / {album.images.length}
              </span>
            </div>
          </div>
        )}

        {/* Related galleries */}
        <section className="section">
          <div className="section-header">
            <h2 className="section-title">Related Galleries</h2>
          </div>
          <div className="photo-grid">
            {relatedGalleries.map(photo => (
              <div key={photo.id} className="thumb">
                <Link to={photo.link}>
                  <AuthenticatedImage src={photo.image} alt={photo.title} loading="lazy" />
                </Link>
                <Link to={photo.link} className="thumb-title">{photo.title}</Link>
              </div>
            ))}
          </div>
        </section>

      </div>
    </div>
  )
}
