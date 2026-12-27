import React, { useState } from 'react'
import ChannelCard from '../components/shared/ChannelCard'
import { mockChannels } from '../data/mockData'

const LETTERS = ['A','B','C','D','E','F','G','H','I','J','K','L','M','N','O','P','Q','R','S','T','U','V','W','X','Y','Z','#']
const SORTS = ['Popular', 'A-Z', 'Most Galleries', 'Newest']

export default function Channels() {
  const [sort, setSort] = useState('Popular')
  const [activeLetter, setActiveLetter] = useState(null)

  const filtered = activeLetter
    ? mockChannels.filter(c => c.name.startsWith(activeLetter))
    : mockChannels

  return (
    <div className="page page-channels">
      <div className="container">

        <div className="page-header">
          <h1 className="page-title">Top Porn Channels</h1>
          <p className="page-desc">
            Browse the best premium porn for free, all sorted by popularity.
            New pics from the top paid porn channels added daily.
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

        {/* Channel grid */}
        <div className="channel-grid">
          {filtered.map(channel => (
            <ChannelCard key={channel.id} channel={channel} />
          ))}
        </div>

      </div>
    </div>
  )
}
