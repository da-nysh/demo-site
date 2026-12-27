import { useEffect, useState } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Layout from './components/layout/Layout'
import Home from './pages/Home'
import Channels from './pages/Channels'
import Pornstars from './pages/Pornstars'
import Model from './pages/Model'
import Album from './pages/Album'
import Category from './pages/Category'
import Search from './pages/Search'
import { AppContext } from './contexts/AppContext'
import Admin from './pages/Admin'

function applyThemeToDOM(theme) {
  const root = document.documentElement
  const dark =
    theme === 'dark' ||
    (theme === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  root.classList.toggle('dark', dark)
  root.setAttribute('data-theme-mode', theme)
}

export default function App() {
  const [theme, setThemeState] = useState(
    () => localStorage.getItem('site-theme') || 'light'
  )
  const setTheme = (t) => {
    setThemeState(t)
    localStorage.setItem('site-theme', t)
  }

  useEffect(() => {
    applyThemeToDOM(theme)
  }, [theme])

  useEffect(() => {
    if (theme !== 'auto') return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const handler = () => applyThemeToDOM('auto')
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [theme])

  return (
    <AppContext.Provider value={{ theme, setTheme }}>
      <BrowserRouter>
        <Routes>
          <Route path="/admin/*" element={<Admin />} />
          <Route path="*" element={
            <Layout>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/channels" element={<Channels />} />
                <Route path="/pornstars" element={<Pornstars />} />
                <Route path="/pornstars/:slug" element={<Model />} />
                <Route path="/model/:slug" element={<Model />} />
                <Route path="/album/:id" element={<Album />} />
                <Route path="/category/:slug" element={<Category />} />
                <Route path="/search" element={<Search />} />
                <Route path="*" element={<Home />} />
              </Routes>
            </Layout>
          } />
        </Routes>
      </BrowserRouter>
    </AppContext.Provider>
  )
}
