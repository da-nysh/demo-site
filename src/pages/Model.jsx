import React from 'react'
import { useParams, Link } from 'react-router-dom'
import { mockModelProfile } from '../data/mockData'

export default function Model() {
  const { name } = useParams()
  const model = mockModelProfile

  return (
    <div className="page page-model">
      <div className="container">

        {/* Breadcrumb */}
        <nav className="breadcrumb">
          <Link to="/">Home</Link>
          <span className="breadcrumb-sep">/</span>
          <Link to="/pornstars">Pornstars</Link>
          <span className="breadcrumb-sep">/</span>
          <span className="breadcrumb-current">{model.name}</span>
        </nav>

        {/* Model profile */}
        <div className="model-profile">
          <div className="model-profile-image">
            <img src={model.image} alt={model.name} />
          </div>
          <div className="model-profile-info">
            <h1 className="model-profile-name">{model.name}</h1>
            <p className="model-profile-desc">{model.description}</p>
            <div className="model-profile-stats">
              <div className="stat">
                <span className="stat-label">Galleries</span>
                <span className="stat-value">{model.galleries}</span>
              </div>
              <div className="stat">
                <span className="stat-label">Born</span>
                <span className="stat-value">{model.birthDate}</span>
              </div>
              <div className="stat">
                <span className="stat-label">Height</span>
                <span className="stat-value">{model.height}</span>
              </div>
              <div className="stat">
                <span className="stat-label">Weight</span>
                <span className="stat-value">{model.weight}</span>
              </div>
              <div className="stat">
                <span className="stat-label">Measurements</span>
                <span className="stat-value">{model.measurements}</span>
              </div>
              <div className="stat">
                <span className="stat-label">Breast Type</span>
                <span className="stat-value">{model.breastType}</span>
              </div>
              <div className="stat">
                <span className="stat-label">Ethnicity</span>
                <span className="stat-value">{model.ethnicity}</span>
              </div>
              <div className="stat">
                <span className="stat-label">Hair</span>
                <span className="stat-value">{model.hairColor}</span>
              </div>
              <div className="stat">
                <span className="stat-label">Tattoos</span>
                <span className="stat-value">{model.tattoos}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Galleries */}
        <section className="section">
          <div className="section-header">
            <h2 className="section-title">{model.name} Galleries ({model.galleries})</h2>
          </div>
          <div className="photo-grid">
            {model.galleries_list.map(g => (
              <div key={g.id} className="thumb">
                <Link to={g.link}>
                  <img src={g.image} alt={g.title} loading="lazy" />
                </Link>
                <Link to={g.link} className="thumb-title">{g.title}</Link>
                <div className="thumb-meta">
                  <span>{g.views} views</span>
                  <span>{g.added}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

      </div>
    </div>
  )
}
