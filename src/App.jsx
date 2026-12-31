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
import { AppContext, StudioLibraryProvider } from './contexts/AppContext'
import { useGoogleAuth } from './contexts/GoogleAuthContext'
import { GoogleAuthProvider } from './contexts/GoogleAuthProvider'
import GoogleSignIn from './components/auth/GoogleSignIn'
import Admin from './pages/Admin'
import Browse from './pages/Browse'
import Channel from './pages/Channel'

function applyThemeToDOM(theme) {
  const root = document.documentElement
  const dark =
    theme === 'dark' ||
    (theme === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  root.classList.toggle('dark', dark)
  root.setAttribute('data-theme-mode', theme)
}

export default function App() {
  return (
    <GoogleAuthProvider>
      <AuthenticatedApp />
    </GoogleAuthProvider>
  )
}

function AuthenticatedApp() {
  const { user, isAuthLoading } = useGoogleAuth()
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

  if (isAuthLoading) {
    return (
      <main className="google-signin-page" aria-busy="true">
        <section className="google-signin-card google-signin-loading" aria-live="polite">
          <span className="google-signin-eyebrow">MEMBER ACCESS</span>
          <h1>Restoring your session<span>.</span></h1>
          <p>Just a moment while we securely check your sign-in.</p>
          <div className="google-signin-status">Preparing secure access…</div>
        </section>
      </main>
    )
  }
  if (!user) return <GoogleSignIn />

  return (
    <StudioLibraryProvider>
      <AppContext.Provider value={{ theme, setTheme }}>
        <BrowserRouter>
          <Routes>
            <Route path="/admin/*" element={<AdminRoute />} />
            <Route path="*" element={
              <Layout>
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/channels" element={<Channels />} />
                  <Route path="/channel/:slug" element={<Channel />} />
                  <Route path="/nstars" element={<Pornstars />} />
                  <Route path="/nstars/:slug" element={<Model />} />
                  <Route path="/model/:slug" element={<Model />} />
                  <Route path="/creators" element={<Browse mode="creators" />} />
                  <Route path="/videos" element={<Browse mode="videos" />} />
                  <Route path="/tags" element={<Browse mode="tags" />} />
                  <Route path="/categories" element={<Browse mode="categories" />} />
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
    </StudioLibraryProvider>
  )
}

function AdminRoute() {
  const { isAdmin, signOut } = useGoogleAuth()
  if (isAdmin) return <Admin />
  return (
    <main className="google-signin-page">
      <section className="google-signin-card">
        <span className="google-signin-eyebrow">STUDIO ACCESS</span>
        <h1>Admin access only<span>.</span></h1>
        <p>This Google account can browse the gallery but can’t manage its content.</p>
        <button type="button" className="login-button" onClick={signOut}>Sign out</button>
      </section>
    </main>
  )
}
