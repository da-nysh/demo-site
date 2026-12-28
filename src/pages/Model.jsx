import { useParams, Link } from 'react-router-dom'
import { useStudioLibrary } from '../contexts/AppContext'
import AuthenticatedImage from '../components/shared/AuthenticatedImage'

export default function Model() {
  const { slug } = useParams()
  const { models } = useStudioLibrary()
  const studioModel = models.find((model) => (
    (model.handle?.replace(/^@/, '') || model.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')) === slug
  ))
  const model = studioModel ? {
    name: studioModel.name,
    slug,
    image: studioModel.image,
    galleries: studioModel.albums,
    description: `${studioModel.name} is featured in ${studioModel.albums} gallery${studioModel.albums === 1 ? '' : 's'}.`,
    galleries_list: [],
  } : null

  if (!model) {
    return (
      <div className="page page-model"><div className="container">
        <div className="empty-state"><h1>Model unavailable</h1><p>This profile does not exist or is no longer active.</p><Link className="btn-filled" to="/pornstars">Browse models</Link></div>
      </div></div>
    )
  }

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
            {model.image ? <AuthenticatedImage src={model.image} alt={model.name} /> : <span className="card-placeholder" aria-label={model.name}>{model.name.charAt(0)}</span>}
          </div>
          <div className="model-profile-info">
            <h1 className="model-profile-name">{model.name}</h1>
            <p className="model-profile-desc">{model.description}</p>
            <div className="model-profile-stats">
              <div className="stat"><span className="stat-label">Galleries</span><span className="stat-value">{model.galleries}</span></div>
              {model.birthDate && <div className="stat"><span className="stat-label">Born</span><span className="stat-value">{model.birthDate}</span></div>}
              {model.height && <div className="stat"><span className="stat-label">Height</span><span className="stat-value">{model.height}</span></div>}
              {model.weight && <div className="stat"><span className="stat-label">Weight</span><span className="stat-value">{model.weight}</span></div>}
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
                  <AuthenticatedImage src={g.image} alt={g.title} loading="lazy" />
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
