import React from 'react'
import { Link } from 'react-router-dom'

export default function ChannelCard({ channel }) {
  return (
    <div className="channel-card">
      <Link to={`/channel/${channel.slug}`} className="channel-card-link">
        <div className="channel-card-image">
          <img src={channel.image} alt={channel.name} loading="lazy" />
        </div>
      </Link>
      <div className="channel-card-content">
        <Link to={`/channel/${channel.slug}`} className="channel-card-title">
          {channel.name}
        </Link>
        <div className="channel-card-meta">
          <span className="channel-card-views">{channel.views}</span>
          <span className="channel-card-galleries">{channel.galleries}</span>
        </div>
      </div>
    </div>
  )
}
