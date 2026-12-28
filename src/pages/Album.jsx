import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useStudioLibrary } from '../contexts/AppContext'
import AuthenticatedImage from '../components/shared/AuthenticatedImage'

export default function Album() {
  const { id } = useParams()
  const [lightboxImg, setLightboxImg] = useState(null)
  const { albums } = useStudioLibrary()
  const studioAlbum = albums.find((album) => String(album.id) === String(id))

  const album = studioAlbum ? {
    id,
    title: studioAlbum.name,
    paysite: 'XOXO Studio',
    tags: ['studio', 'uploaded'],
    added: studioAlbum.date,
    views: `${studioAlbum.photos} photos`,
    images: studioAlbum.images?.length
      ? studioAlbum.images
      : [{ id: `${id}-cover`, thumb: studioAlbum.cover, url: studioAlbum.cover }],
  } : null

  if (!album) {
    return (
      <div className="page page-album"><div className="container">
        <div className="empty-state"><h1>Album unavailable</h1><p>This gallery does not exist or has not been published.</p><Link className="btn-filled" to="/">Browse galleries</Link></div>
      </div></div>
    )
  }

  const relatedGalleries = []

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
          <div className="album-tags">
            {album.tags.map(tag => (
              <Link key={tag} to={`/tag/${tag}`} className="tag-chip">{tag}</Link>
            ))}
          </div>
        </div>

        {/* Image grid */}
        <div className="album-grid">
          {album.images.map(img => (
            <div
              key={img.id}
              className="album-thumb"
              onClick={() => setLightboxImg(img.url)}
            >
              <AuthenticatedImage src={img.thumb} alt={`Photo ${img.id}`} loading="lazy" />
            </div>
          ))}
        </div>

        {/* Lightbox */}
        {lightboxImg && (
          <div className="lightbox" onClick={() => setLightboxImg(null)}>
            <button className="lightbox-close" onClick={() => setLightboxImg(null)}>✕</button>
            <AuthenticatedImage src={lightboxImg} alt="Full size" onClick={e => e.stopPropagation()} />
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
