import { useState } from 'react'
import ChannelCard from '../components/shared/ChannelCard'
import { useStudioLibrary } from '../contexts/AppContext'

const LETTERS = ['A','B','C','D','E','F','G','H','I','J','K','L','M','N','O','P','Q','R','S','T','U','V','W','X','Y','Z','#']
const SORTS = ['Popular', 'A-Z', 'Most Galleries', 'Newest']

export default function Channels() {
  const [sort, setSort] = useState('Popular')
  const [activeLetter, setActiveLetter] = useState(null)
  const { channels } = useStudioLibrary()
  const studioChannels = channels
    .filter((channel) => channel.status !== 'Paused')
    .map((channel) => ({
      id: channel.id,
      name: channel.name,
      slug: channel.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
      image: channel.image,
      imageThumb: channel.imageThumb,
      views: 'Studio collection',
      galleries: `${channel.albums} galleries`,
    }))
  const allChannels = [...studioChannels]

  const filtered = activeLetter
    ? allChannels.filter(c => c.name.toUpperCase().startsWith(activeLetter))
    : allChannels

  const sorted = [...filtered].sort((a, b) => {
    if (sort === 'A-Z') return a.name.localeCompare(b.name)
    if (sort === 'Newest') return String(b.id).localeCompare(String(a.id))
    return 0
  })

  return (
    <div className="page page-channels">
      <div className="container">

        <div className="page-header">
          <h1 className="page-title">Top n Channels</h1>
          <p className="page-desc">
            Browse channels and collections managed in your Studio library.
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
          {sorted.length ? sorted.map(channel => (
            <ChannelCard key={channel.id} channel={channel} />
          )) : <div className="empty-state"><h2>No channels yet</h2><p>Create a channel in Studio to start organizing your library.</p></div>}
        </div>

      </div>
    </div>
  )
}
