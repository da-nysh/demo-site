import { Link } from 'react-router-dom'
import AuthenticatedImage from './AuthenticatedImage'

export default function ChannelCard({ channel }) {
  return (
    <div className="channel-card">
      <Link to={`/channel/${channel.slug}`} className="channel-card-link">
        <div className="channel-card-image">
          {channel.image ? <AuthenticatedImage src={channel.imageThumb || channel.image} alt={channel.name} loading="lazy" /> : <span className="card-placeholder" aria-label={channel.name}>{channel.name.charAt(0)}</span>}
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
