import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import PhotoCard from '../components/shared/PhotoCard'
import { mockPhotos, mockCategories } from '../data/mockData'

const SORTS = ['Most Popular', 'Most Recent', 'Top Rated', 'Most Viewed']

export default function Category() {
  const { slug } = useParams()
  const [sort, setSort] = useState('Most Popular')

  const category = mockCategories.find(c => c.slug === slug) || {
    name: slug?.replace(/-/g, ' ') || 'Category',
    slug,
    count: '0'
  }
  const browseCategories = mockCategories
    .filter(item => item.slug !== category.slug)
    .slice(0, 8)

  return (
    <div className="page page-category">
      <div className="container">
        <div className="category-page-heading">
          <h1 className="page-title">{category.name} Porn Pics</h1>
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

        <nav className="category-browse-links" aria-label="Browse categories">
          {browseCategories.map(item => (
            <Link key={item.id} to={`/category/${item.slug}`} className="category-browse-chip">
              {item.name}
            </Link>
          ))}
        </nav>

        <div className="photo-grid category-photo-grid">
          {mockPhotos.map(photo => (
            <PhotoCard key={photo.id} photo={photo} variant="tile" />
          ))}
        </div>

      </div>
    </div>
  )
}
