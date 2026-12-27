import React, { useState, useRef, useEffect } from 'react'
import { useTheme } from '../../contexts/AppContext'

const THEMES = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'auto', label: 'Auto' },
]

export default function ThemeSwitcher({ mobile = false }) {
  const { theme, setTheme } = useTheme()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const handleSelect = (val) => {
    setTheme(val)
    setOpen(false)
  }

  if (mobile) {
    return (
      <div className="mobile-theme-buttons">
        {THEMES.map((t) => (
          <button
            key={t.value}
            className={`list-item theme-option${theme === t.value ? ' forced-active' : ''}`}
            onClick={() => handleSelect(t.value)}
          >
            <span className="list-item__label">{t.label}</span>
          </button>
        ))}
      </div>
    )
  }

  return (
    <div className="dropdown-container theme-dropdown" ref={ref}>
      <button
        className="theme-toggle-btn"
        aria-label="Appearance"
        onClick={() => setOpen((v) => !v)}
        title={`Theme: ${theme}`}
      >
        {theme === 'light' && (
          <svg viewBox="0 0 24 24" width="18" height="18">
            <path fill="currentColor" d="M12 7c-2.76 0-5 2.24-5 5s2.24 5 5 5 5-2.24 5-5-2.24-5-5-5zM2 13h2c.55 0 1-.45 1-1s-.45-1-1-1H2c-.55 0-1 .45-1 1s.45 1 1 1zm18 0h2c.55 0 1-.45 1-1s-.45-1-1-1h-2c-.55 0-1 .45-1 1s.45 1 1 1zM11 2v2c0 .55.45 1 1 1s1-.45 1-1V2c0-.55-.45-1-1-1s-1 .45-1 1zm0 18v2c0 .55.45 1 1 1s1-.45 1-1v-2c0-.55-.45-1-1-1s-1 .45-1 1zM5.99 4.58a.996.996 0 00-1.41 0 .996.996 0 000 1.41l1.06 1.06c.39.39 1.03.39 1.41 0s.39-1.03 0-1.41L5.99 4.58zm12.37 12.37a.996.996 0 00-1.41 0 .996.996 0 000 1.41l1.06 1.06c.39.39 1.03.39 1.41 0a.996.996 0 000-1.41l-1.06-1.06zm1.06-12.37l-1.06 1.06a.996.996 0 000 1.41c.39.39 1.03.39 1.41 0l1.06-1.06a.996.996 0 000-1.41-.996.996 0 00-1.41 0zM7.05 18.36l-1.06 1.06a.996.996 0 000 1.41c.39.39 1.03.39 1.41 0l1.06-1.06a.996.996 0 000-1.41-.99.99 0 00-1.41 0z" />
          </svg>
        )}
        {theme === 'dark' && (
          <svg viewBox="0 0 24 24" width="18" height="18">
            <path fill="currentColor" d="M12 3c-4.97 0-9 4.03-9 9s4.03 9 9 9 9-4.03 9-9c0-.46-.04-.92-.1-1.36-.98 1.37-2.58 2.26-4.4 2.26-2.98 0-5.4-2.42-5.4-5.4 0-1.81.89-3.42 2.26-4.4-.44-.06-.9-.1-1.36-.1z" />
          </svg>
        )}
        {theme === 'auto' && (
          <svg viewBox="0 0 24 24" width="18" height="18">
            <path fill="currentColor" d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18V4c4.41 0 8 3.59 8 8s-3.59 8-8 8z" />
          </svg>
        )}
      </button>

      {open && (
        <div className="dd_content theme-menu">
          {THEMES.map((t) => (
            <button
              key={t.value}
              className={`list-item theme-option${theme === t.value ? ' forced-active' : ''}`}
              onClick={() => handleSelect(t.value)}
            >
              <span className="list-item__label">{t.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
