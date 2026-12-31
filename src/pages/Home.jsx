import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import PhotoCard from '../components/shared/PhotoCard'
import { useStudioLibrary } from '../contexts/AppContext'
import { getRandomAlbumThumbnail } from '../utils/albumThumbnail'

export default function Home() {
  const { albums, isLoading, loadError, retry } = useStudioLibrary()
  const studioPhotos = useMemo(() => albums
    .filter((album) => album.status === 'Published')
    .map((album) => ({
      id: album.id,
      title: album.name,
      image: getRandomAlbumThumbnail(album),
      link: `/album/${album.id}`,
      views: `${album.photos} photos`,
      added: album.date,
      duration: `${album.photos} pics`,
      tags: [],
    })), [albums])
  const photos = [...studioPhotos]

  return (
    <div className="page page-home">
      <div className="container">

        {/* Photo grid */}
        <section className="section">
          {isLoading ? (
            <div className="empty-state album-loading-state" role="status" aria-live="polite">
              <div className="loading-spinner" aria-hidden="true" />
              <h2>Loading galleries</h2>
              <p>We’re getting the latest galleries ready for you.</p>
            </div>
          ) : loadError ? (
            <div className="empty-state" role="alert"><h2>Gallery loading failed</h2><p>{loadError}</p><button className="btn-filled" type="button" onClick={retry}>Retry loading</button></div>
          ) : photos.length ? (
            <div id="tiles" className="photo-grid">
              {photos.map(photo => (
                <PhotoCard key={photo.id} photo={photo} variant="tile" />
              ))}
            </div>
          ) : (
            <div className="empty-state"><h2>No published galleries yet</h2><p>Upload media in Studio and publish an album to display it here.</p><Link className="btn-filled" to="/admin">Open Studio</Link></div>
          )}
        </section>

        {/* Categories section */}
        <section className="section">
          <div className="section-header">
            <h2 className="section-title">Popular Categories</h2>
            <Link to="/categories" className="section-more">See All</Link>
          </div>
          <div className="empty-state"><p>No category collections have been published yet.</p><Link className="btn-filled" to="/admin">Open Studio</Link></div>
        </section>

      </div>
    </div>
  )
}
