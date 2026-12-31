import { Link } from 'react-router-dom'
import AuthenticatedImage from './AuthenticatedImage'

export default function PhotoCard({ photo, variant = 'card' }) {
  return (
    <div className={`photo-card${variant === 'tile' ? ' photo-card--tile' : ''}`}>
      <Link to={photo.link} className="photo-card-link">
        <AuthenticatedImage src={photo.imageThumb || photo.image} alt={photo.title} className="photo-card-img" loading="lazy" />
        {variant !== 'tile' && <span className="photo-card-badge">{photo.duration}</span>}
      </Link>
      {variant !== 'tile' && (
        <div className="photo-card-info">
          <Link to={photo.link} className="photo-card-title">{photo.title}</Link>
          <div className="photo-card-meta">
            <span>{photo.views}</span>
            <span>{photo.added}</span>
          </div>
        </div>
      )}
    </div>
  )
}
