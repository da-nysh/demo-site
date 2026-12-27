import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { mockAlbumImages, mockPhotos } from '../data/mockData'

export default function Album() {
  const { id } = useParams()
  const [lightboxImg, setLightboxImg] = useState(null)

  const album = {
    id,
    title: id === '3'
      ? 'Alluring MILF Jasmine Grey toys her wet pussy then fucks her fitness trainer'
      : 'White chick displays her big ass in black stockings and high heels',
    paysite: 'BigWetButts',
    tags: id === '3'
      ? ['Jasmine Grey', 'MILF', 'toys', 'fitness trainer']
      : ['big ass', 'stockings', 'high heels', 'white', 'solo'],
    added: '3 days ago',
    views: '24.8K',
    images: mockAlbumImages
  }

  const relatedGalleries = mockPhotos.slice(0, 6)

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
              <img src={img.thumb} alt={`Photo ${img.id}`} loading="lazy" />
            </div>
          ))}
        </div>

        {/* Lightbox */}
        {lightboxImg && (
          <div className="lightbox" onClick={() => setLightboxImg(null)}>
            <button className="lightbox-close" onClick={() => setLightboxImg(null)}>✕</button>
            <img src={lightboxImg} alt="Full size" onClick={e => e.stopPropagation()} />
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
                  <img src={photo.image} alt={photo.title} loading="lazy" />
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
