import React from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import PhotoCard from '../components/shared/PhotoCard'
import { mockPhotos } from '../data/mockData'

export default function Search() {
  const [searchParams] = useSearchParams()
  const query = searchParams.get('q') || ''

  const results = query
    ? mockPhotos.filter((p) =>
        p.title.toLowerCase().includes(query.toLowerCase())
      )
    : mockPhotos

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
