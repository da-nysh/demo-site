import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import PhotoCard from '../components/shared/PhotoCard'
import CategoryCard from '../components/shared/CategoryCard'
import { mockPhotos, mockCategories } from '../data/mockData'

const FILTERS = ['Most Popular', 'Most Recent', 'Top Rated', 'Most Liked', 'Most Viewed']

export default function Home() {
  const [activeFilter, setActiveFilter] = useState('Most Popular')

  return (
    <div className="page page-home">
      <div className="container">

        {/* Filter bar */}
        <div className="filter-bar">
          {FILTERS.map(f => (
            <button
              key={f}
              className={`filter-btn ${activeFilter === f ? 'active' : ''}`}
              onClick={() => setActiveFilter(f)}
            >
              {f}
            </button>
          ))}
        </div>

        {/* Photo grid */}
        <section className="section">
          <div id="tiles" className="photo-grid">
            {mockPhotos.map(photo => (
              <PhotoCard key={photo.id} photo={photo} variant="tile" />
            ))}
          </div>
        </section>

        {/* Categories section */}
        <section className="section">
          <div className="section-header">
            <h2 className="section-title">Popular Categories</h2>
            <Link to="/categories" className="section-more">See All</Link>
          </div>
          <div className="category-grid">
            {mockCategories.slice(0, 12).map(cat => (
              <CategoryCard key={cat.id} category={cat} />
            ))}
          </div>
        </section>

      </div>
    </div>
  )
}
