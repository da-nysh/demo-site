import { useState, useRef, useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import ThemeSwitcher from '../shared/ThemeSwitcher'
import { useGoogleAuth } from '../../contexts/GoogleAuthContext'

const navItems = [
  {
    label: 'Pics',
    dropdown: [
      { label: 'Most Popular', to: '/?sort=popular' },
      { label: 'Most Recent', to: '/?sort=recent' },
      { label: 'Top Rated', to: '/?sort=rating' },
      { label: 'Most Liked', to: '/?sort=likes' },
      { label: 'Most Viewed', to: '/?sort=views' },
      { label: 'Most Commented', to: '/?sort=comments' },
    ],
  },
  { label: 'Tags', to: '/tags' },
  { label: 'Pornstars', to: '/pornstars' },
  { label: 'Creators', to: '/creators' },
  { label: 'Channels', to: '/channels' },
  { label: 'Videos', to: '/videos' },
]

function NavItem({ item, isActive }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  if (!item.dropdown) {
    return (
      <li>
        <Link
          className={`nav-link${isActive ? ' active' : ''}`}
          to={item.to}
          aria-current={isActive ? 'page' : undefined}
        >
          {item.label}
        </Link>
      </li>
    )
  }

  return (
    <li ref={ref} className="nav-item-dropdown">
      <button
        type="button"
        className="nav-link nav-link--dropdown"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="pics-nav-menu"
      >
        {item.label}
        <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
          <path fill="currentColor" d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z" />
        </svg>
      </button>
      {open && (
        <div id="pics-nav-menu" className="nav-dropdown" onClick={() => setOpen(false)}>
          {item.dropdown.map((sub) => (
            <Link key={sub.label} to={sub.to} className="nav-dropdown-item">
              {sub.label}
            </Link>
          ))}
        </div>
      )}
    </li>
  )
}

export default function Navigation() {
  const location = useLocation()
  const { isAdmin, signOut } = useGoogleAuth()
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <nav className="nav" aria-label="Primary navigation">
      <div className="nav-section">

        {/* Mobile menu toggle */}
        <button
          type="button"
          className="nav-button-menu btn-icon mobile-only"
          aria-label="Menu"
          aria-expanded={mobileOpen}
          aria-controls="mobile-navigation"
          onClick={() => setMobileOpen((v) => !v)}
        >
          {mobileOpen ? (
            <svg viewBox="0 0 24 24" width="22" height="22">
              <path fill="currentColor" d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" width="22" height="22">
              <path fill="currentColor" d="M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z" />
            </svg>
          )}
        </button>

        {/* Desktop nav links */}
        <ul className="nav-menu">
          {navItems.map((item) => (
            <NavItem
              key={item.label}
              item={item}
              isActive={item.dropdown ? location.pathname === '/' : location.pathname === item.to}
            />
          ))}
        </ul>

        {/* Right: theme switcher */}
        <div className="nav-right">
          <ThemeSwitcher />
        </div>
      </div>

      {/* Mobile slide-out */}
      {mobileOpen && (
        <div id="mobile-navigation" className="mobile-menu" onClick={(e) => e.target === e.currentTarget && setMobileOpen(false)}>
          <div className="mobile-menu__inner">
            <div className="mobile-menu__auth">
              {isAdmin && <Link className="btn-filled" to="/admin" onClick={() => setMobileOpen(false)}>Open Studio</Link>}
              <button className="btn-filled" type="button" onClick={() => { signOut(); setMobileOpen(false) }}>Sign out</button>
            </div>
            <div className="mobile-menu__divider" />
            <div className="mobile-menu__links">
              {navItems.map((item) =>
                item.dropdown ? (
                  <div key={item.label}>
                    <span className="mobile-nav-label">{item.label}</span>
                    {item.dropdown.map((sub) => (
                      <Link
                        key={sub.label}
                        className="mobile-nav-sublink"
                        to={sub.to}
                        onClick={() => setMobileOpen(false)}
                      >
                        {sub.label}
                      </Link>
                    ))}
                  </div>
                ) : (
                  <Link
                    key={item.label}
                    className={`mobile-nav-link${location.pathname === item.to ? ' active' : ''}`}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                  >
                    {item.label}
                  </Link>
                )
              )}
            </div>
            <div className="mobile-menu__divider" />
            <div className="mobile-menu__theme">
              <span className="mobile-nav-label">Appearance</span>
              <ThemeSwitcher mobile />
            </div>
          </div>
          <div className="mobile-menu__backdrop" onClick={() => setMobileOpen(false)} />
        </div>
      )}
    </nav>
  )
}
