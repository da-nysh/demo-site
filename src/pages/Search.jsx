import { useMemo } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import PhotoCard from '../components/shared/PhotoCard'
import { useStudioLibrary } from '../contexts/AppContext'
import { getRandomAlbumThumbnail } from '../utils/albumThumbnail'

export default function Search() {
  const [searchParams] = useSearchParams()
  const query = searchParams.get('q') || ''
  const { albums, channels, models } = useStudioLibrary()
  const studioResults = useMemo(() => [
    ...albums.filter((album) => album.status === 'Published').map((album) => ({
      id: album.id,
      title: album.name,
      image: getRandomAlbumThumbnail(album),
      link: `/album/${album.id}`,
    })),
    ...channels.map((channel) => ({
      id: `channel-${channel.id}`,
      title: channel.name,
      image: channel.image,
      imageThumb: channel.imageThumb,
      link: `/channel/${channel.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`,
    })),
    ...models.map((model) => ({
      id: `model-${model.id}`,
      title: model.name,
      image: model.image,
      imageThumb: model.imageThumb,
      link: `/model/${model.handle?.replace(/^@/, '') || model.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    })),
  ], [albums, channels, models])
  const searchable = [...studioResults]

  const results = query
    ? searchable.filter((p) =>
        p.title.toLowerCase().includes(query.toLowerCase())
      )
    : searchable

  return (
    <div className="page page-search">
      <div className="container">
        <div className="page-header">
          <h1 className="page-title">
            {query ? `Search: "${query}"` : 'All Galleries'}
          </h1>
          <p className="page-desc">{results.length} results found</p>
        </div>

        {results.length > 0 ? (
          <div className="photo-grid">
            {results.map((photo) => (
              <PhotoCard key={photo.id} photo={photo} />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <p>No results found for <strong>{query}</strong>.</p>
            <Link to="/" className="btn-filled">Browse All Galleries</Link>
          </div>
        )}
      </div>
    </div>
  )
}
