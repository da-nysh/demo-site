import React from 'react'
import { Link } from 'react-router-dom'

export default function ModelCard({ model }) {
  return (
    <div className="model-card">
      <Link to={`/model/${model.slug}`} className="model-card-link">
        <div className="model-card-image">
          <img src={model.image} alt={model.name} loading="lazy" />
        </div>
      </Link>
      <div className="model-card-content">
        <Link to={`/model/${model.slug}`} className="model-card-name">
          {model.name}
        </Link>
        <span className="model-card-galleries">{model.galleries} galleries</span>
      </div>
    </div>
  )
}
