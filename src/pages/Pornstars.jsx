import React, { useState } from 'react'
import ModelCard from '../components/shared/ModelCard'
import { mockModels } from '../data/mockData'

const LETTERS = ['A','B','C','D','E','F','G','H','I','J','K','L','M','N','O','P','Q','R','S','T','U','V','W','X','Y','Z','#']
const SORTS = ['Most Popular', 'A-Z', 'Most Galleries', 'Newest']

export default function Pornstars() {
  const [sort, setSort] = useState('Most Popular')
  const [activeLetter, setActiveLetter] = useState(null)

  const filtered = activeLetter
    ? mockModels.filter(m => m.name.startsWith(activeLetter))
    : mockModels

  return (
    <div className="page page-pornstars">
      <div className="container">

        <div className="page-header">
          <h1 className="page-title">Best Pornstars</h1>
          <p className="page-desc">
            Browse over 20,000 of the most popular pornstars for FREE!
            Free porn pictures of the top female porn stars hand picked and updated daily.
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
          {filtered.map(model => (
            <ModelCard key={model.id} model={model} />
          ))}
        </div>

      </div>
    </div>
  )
}
