import { Link } from 'react-router-dom'
import AuthenticatedImage from './AuthenticatedImage'

export default function ModelCard({ model }) {
  return (
    <div className="model-card">
      <Link to={`/model/${model.slug}`} className="model-card-link">
        <div className="model-card-image">
          {model.image ? <AuthenticatedImage src={model.imageThumb || model.image} alt={model.name} loading="lazy" /> : <span className="card-placeholder" aria-label={model.name}>{model.name.charAt(0)}</span>}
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
