import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import SearchBar from '../shared/SearchBar'
import { useGoogleAuth } from '../../contexts/GoogleAuthContext'

export default function Header() {
  const { user, isAdmin, signOut } = useGoogleAuth()
  const [searchOpen, setSearchOpen] = useState(false)
  const headerRef = useRef(null)

  useEffect(() => {
    const closeMenus = (event) => {
      if (headerRef.current && !headerRef.current.contains(event.target)) {
        setSearchOpen(false)
      }
    }
    document.addEventListener('mousedown', closeMenus)
    return () => document.removeEventListener('mousedown', closeMenus)
  }, [])

  return (
    <header className="header" ref={headerRef}>
      <div className="header-section">
        <div className="logo-section">
          <Link to="/" className="logo-link" aria-label="XOXO home">
            <img className="logo-image" src="/pornpics-logo.svg" alt="XOXO" />
          </Link>
        </div>
        <button
          className="nav-button-search btn-icon"
          type="button"
          aria-label="Search"
          aria-expanded={searchOpen}
          aria-controls="header-search"
          onClick={() => setSearchOpen((open) => !open)}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path fill="currentColor" d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z" />
          </svg>
        </button>

        <div id="header-search" className={`search-section${searchOpen ? ' search-section--open' : ''}`}>
          <SearchBar onSubmit={() => setSearchOpen(false)} />
        </div>

        <div className="header-actions">
          <div className="login-section active">
            {isAdmin && <Link to="/admin" className="login-button">Studio</Link>}
            <button type="button" className="login-button" onClick={signOut} aria-label={`Sign out ${user.email}`}>Sign out</button>
          </div>

          <div className="user-section">
            <Link to="/pornstars" className="favorite-button" aria-label="Browse models">
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path fill="currentColor" d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
              </svg>
              <span className="favorite-text">Favorites</span>
            </Link>
          </div>
        </div>
      </div>
    </header>
  )
}
