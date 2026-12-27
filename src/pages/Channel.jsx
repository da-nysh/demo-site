import { Link, useParams } from 'react-router-dom'
import { useStudioLibrary } from '../contexts/AppContext'

export default function Channel() {
  const { slug } = useParams()
  const { channels } = useStudioLibrary()
  const studioChannel = channels.find((channel) =>
    channel.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') === slug
  )
  const name = studioChannel?.name || slug?.replace(/-/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()) || 'Channel'

  return (
    <div className="page"><div className="container">
      <nav className="breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span className="breadcrumb-sep">/</span><Link to="/channels">Channels</Link><span className="breadcrumb-sep">/</span><span>{name}</span></nav>
      <div className="page-header"><h1 className="page-title">{name}</h1><p className="page-desc">{studioChannel?.category || 'Browse galleries from this channel.'}</p></div>
      {studioChannel ? (
        <div className="empty-state"><p>Albums assigned to this channel will appear here.</p></div>
      ) : (
        <div className="empty-state"><h2>Channel unavailable</h2><p>This channel does not exist or is paused.</p><Link className="btn-filled" to="/channels">Browse channels</Link></div>
      )}
    </div></div>
  )
}
