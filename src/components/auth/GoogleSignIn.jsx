import { useEffect, useRef, useState } from 'react'
import { useGoogleAuth } from '../../contexts/GoogleAuthContext'
import './GoogleSignIn.css'

const googleScriptUrl = 'https://accounts.google.com/gsi/client'

export default function GoogleSignIn() {
  const buttonRef = useRef(null)
  const [scriptError, setScriptError] = useState('')
  const [isSigningIn, setIsSigningIn] = useState(false)
  const {
    googleClientId,
    configError,
    isConfigLoading,
    authError,
    clearAuthError,
    signIn,
  } = useGoogleAuth()

  useEffect(() => {
    if (!googleClientId || !buttonRef.current) return undefined
    let active = true

    const renderButton = () => {
      if (!active || !window.google?.accounts?.id || !buttonRef.current) return
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async ({ credential }) => {
          if (!credential) return
          setIsSigningIn(true)
          clearAuthError()
          try {
            await signIn(credential)
          } catch {
            setIsSigningIn(false)
          }
        },
        auto_select: false,
      })
      window.google.accounts.id.renderButton(buttonRef.current, {
        theme: 'outline',
        size: 'large',
        shape: 'pill',
        text: 'continue_with',
        width: 320,
      })
    }

    const existingScript = document.querySelector(`script[src="${googleScriptUrl}"]`)
    if (window.google?.accounts?.id) {
      renderButton()
    } else if (existingScript) {
      existingScript.addEventListener('load', renderButton, { once: true })
    } else {
      const script = document.createElement('script')
      script.src = googleScriptUrl
      script.async = true
      script.defer = true
      script.onload = renderButton
      script.onerror = () => setScriptError('Google sign-in could not load. Check your connection and try again.')
      document.head.appendChild(script)
    }

    return () => {
      active = false
      existingScript?.removeEventListener('load', renderButton)
    }
  }, [googleClientId, signIn, clearAuthError])

  return (
    <main className="google-signin-page">
      <section className="google-signin-card" aria-labelledby="google-signin-title">
        <a className="google-signin-brand" href="/" aria-label="XOXO home">
          <img src="/pornpics-logo.svg" alt="XOXO" />
        </a>
        <span className="google-signin-eyebrow">MEMBER ACCESS</span>
        <h1 id="google-signin-title">Sign in to continue<span>.</span></h1>
        <p>Use a Gmail account to browse the gallery and its images.</p>
        {isConfigLoading
          ? <div className="google-signin-status" role="status">Preparing secure sign-in…</div>
          : configError
            ? <div className="google-signin-error" role="alert">Google sign-in isn’t configured yet. Ask the site administrator to finish OAuth setup.</div>
            : <div ref={buttonRef} className="google-signin-button" aria-label="Continue with Google" />}
        {isSigningIn && <div className="google-signin-status" role="status">Verifying your Google account…</div>}
        {(authError || scriptError) && <div className="google-signin-error" role="alert">{authError || scriptError}</div>}
        <p className="google-signin-footnote">Only approved Google accounts can access this site.</p>
      </section>
    </main>
  )
}
