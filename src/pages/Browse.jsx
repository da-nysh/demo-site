import { Link } from 'react-router-dom'
import { useStudioLibrary } from '../contexts/AppContext'

const copy = {
  categories: { title: 'Browse Categories', description: 'Explore popular categories and collections.' },
  tags: { title: 'Browse Tags', description: 'Discover galleries by topic and tag.' },
  creators: { title: 'Creators', description: 'Follow channels and independent creators.' },
  videos: { title: 'Videos', description: 'Video browsing is coming soon. Explore photo galleries meanwhile.' },
}

export default function Browse({ mode }) {
  const content = copy[mode] || copy.categories
  const { albums } = useStudioLibrary()

  if (mode === 'categories') {
    return (
      <div className="page"><div className="container">
        <div className="page-header"><h1 className="page-title">{content.title}</h1><p className="page-desc">{content.description}</p></div>
        <div className="empty-state"><h2>No category catalog yet</h2><p>Add and publish albums in Studio to build your gallery catalog.</p><Link className="btn-filled" to="/admin">Open Studio</Link></div>
      </div></div>
    )
  }

  if (mode === 'tags') {
    const tags = [...new Set(albums.filter((album) => album.status === 'Published').flatMap((album) => album.tags || []))]
    if (!tags.length) {
      return (
        <div className="page"><div className="container">
          <div className="page-header"><h1 className="page-title">{content.title}</h1><p className="page-desc">{content.description}</p></div>
          <div className="empty-state"><h2>No tags yet</h2><p>Add tag data to published albums in Studio.</p><Link className="btn-filled" to="/admin">Open Studio</Link></div>
        </div></div>
      )
    }
    return (
      <div className="page"><div className="container">
        <div className="page-header"><h1 className="page-title">{content.title}</h1><p className="page-desc">{content.description}</p></div>
        <div className="category-browse-links">{tags.map((tag) => <Link key={tag} className="category-browse-chip" to={`/search?q=${encodeURIComponent(tag)}`}>{tag}</Link>)}</div>
      </div></div>
    )
  }

  return (
    <div className="page"><div className="container">
      <div className="page-header"><h1 className="page-title">{content.title}</h1><p className="page-desc">{content.description}</p></div>
      <div className="empty-state"><Link className="btn-filled" to="/channels">{mode === 'creators' ? 'Browse channels' : 'Browse galleries'}</Link></div>
    </div></div>
  )
}
