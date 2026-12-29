import { useMemo, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import PhotoCard from '../components/shared/PhotoCard'
import { useStudioLibrary } from '../contexts/AppContext'
import { getRandomAlbumThumbnail } from '../utils/albumThumbnail'

const SORTS = ['Most Popular', 'Most Recent', 'Top Rated', 'Most Viewed']

export default function Category() {
  const { slug } = useParams()
  const [sort, setSort] = useState('Most Popular')
  const { albums } = useStudioLibrary()
  const categoryName = slug?.replace(/-/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()) || 'Category'
  const photos = useMemo(() => albums
    .filter((album) => album.status === 'Published')
    .map((album) => ({
      id: album.id,
      title: album.name,
      image: getRandomAlbumThumbnail(album),
      link: `/album/${album.id}`,
      views: `${album.photos} photos`,
      added: album.date,
      duration: `${album.photos} pics`,
    })), [albums])

  const category = { name: categoryName, slug }

  return (
    <div className="page page-category">
      <div className="container">
        <div className="category-page-heading">
          <h1 className="page-title">{category.name} n Pics</h1>
          <label className="category-sort">
            <select
              className="category-sort-select"
              aria-label="Sort galleries"
              value={sort}
              onChange={event => setSort(event.target.value)}
            >
              {SORTS.map(option => <option key={option}>{option}</option>)}
            </select>
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <path fill="currentColor" d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6z" />
            </svg>
          </label>
        </div>

        {photos.length ? (
          <div className="photo-grid category-photo-grid">
            {photos.map(photo => (
              <PhotoCard key={photo.id} photo={photo} variant="tile" />
            ))}
          </div>
        ) : (
          <div className="empty-state"><h2>No galleries in this category yet</h2><p>Published albums will appear here as content is added.</p><Link className="btn-filled" to="/admin">Open Studio</Link></div>
        )}

      </div>
    </div>
  )
}
