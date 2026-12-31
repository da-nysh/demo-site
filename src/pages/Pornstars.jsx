import { useState } from 'react'
import ModelCard from '../components/shared/ModelCard'
import { useStudioLibrary } from '../contexts/AppContext'

const LETTERS = ['A','B','C','D','E','F','G','H','I','J','K','L','M','N','O','P','Q','R','S','T','U','V','W','X','Y','Z','#']
const SORTS = ['Most Popular', 'A-Z', 'Most Galleries', 'Newest']

export default function nstars() {
  const [sort, setSort] = useState('Most Popular')
  const [activeLetter, setActiveLetter] = useState(null)
  const { models } = useStudioLibrary()
  const studioModels = models.map((model) => ({
    id: model.id,
    name: model.name,
    slug: model.handle?.replace(/^@/, '') || model.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    image: model.image,
    imageThumb: model.imageThumb,
    galleries: model.albums,
  }))
  const allModels = [...studioModels]

  const filtered = activeLetter
    ? allModels.filter(m => m.name.toUpperCase().startsWith(activeLetter))
    : allModels
  const sorted = [...filtered].sort((a, b) => {
    if (sort === 'A-Z') return a.name.localeCompare(b.name)
    if (sort === 'Most Galleries') return b.galleries - a.galleries
    if (sort === 'Newest') return String(b.id).localeCompare(String(a.id))
    return 0
  })

  return (
    <div className="page page-nstars">
      <div className="container">

        <div className="page-header">
          <h1 className="page-title">Best nstars</h1>
          <p className="page-desc">
            Browse model profiles managed in your Studio library.
          </p>
        </div>

        {/* Sort bar */}
        <div className="filter-bar">
          {SORTS.map(s => (
            <button
              key={s}
              className={`filter-btn ${sort === s ? 'active' : ''}`}
              onClick={() => setSort(s)}
            >
              {s}
            </button>
          ))}
        </div>

        {/* Alphabet filter */}
        <div className="alpha-bar">
          <button
            className={`alpha-btn ${!activeLetter ? 'active' : ''}`}
            onClick={() => setActiveLetter(null)}
          >
            All
          </button>
          {LETTERS.map(l => (
            <button
              key={l}
              className={`alpha-btn ${activeLetter === l ? 'active' : ''}`}
              onClick={() => setActiveLetter(activeLetter === l ? null : l)}
            >
              {l}
            </button>
          ))}
        </div>

        {/* Model grid */}
        <div className="model-grid">
          {sorted.length ? sorted.map(model => (
            <ModelCard key={model.id} model={model} />
          )) : <div className="empty-state"><h2>No model profiles yet</h2><p>Add profiles in Studio to feature them here.</p></div>}
        </div>

      </div>
    </div>
  )
}
