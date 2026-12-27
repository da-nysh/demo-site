import React from 'react'
import { Link } from 'react-router-dom'

export default function CategoryCard({ category }) {
  return (
    <div className="thumbwook">
      <Link to={`/category/${category.slug}`} className="thumbwook-link">
        <div className="thumbwook-image">
          <img src={category.image} alt={category.name} loading="lazy" />
          <span className="thumbwook-overlay">
            <span className="thumbwook-count">{category.count}</span>
          </span>
        </div>
      </Link>
      <Link to={`/category/${category.slug}`} className="thumbwook-title">
        {category.name}
      </Link>
    </div>
  )
}
