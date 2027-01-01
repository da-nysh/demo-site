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
    retryConfig,
    retrySession,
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
      if (existingScript.dataset.loaded === 'true') renderButton()
    } else {
      const script = document.createElement('script')
      script.src = googleScriptUrl
      script.async = true
      script.defer = true
      script.onload = () => {
        script.dataset.loaded = 'true'
        renderButton()
      }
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
          <img src="/npics-logo.svg" alt="XOXO" />
        </a>
        <span className="google-signin-eyebrow">MEMBER ACCESS</span>
        <h1 id="google-signin-title">Sign in to continue<span>.</span></h1>
        <p>Use a Gmail account to continue using the site.</p>
        {isConfigLoading
          ? <div className="google-signin-status" role="status" aria-live="polite">Preparing secure sign-in…</div>
          : configError
            ? <div className="google-signin-error" role="alert">
                <span>{configError}</span>
                <button type="button" className="login-button google-signin-retry" onClick={retryConfig}>Try again</button>
              </div>
            : <div ref={buttonRef} className="google-signin-button" aria-label="Continue with Google" />}
        {isSigningIn && <div className="google-signin-status" role="status">Verifying your Google account…</div>}
        {(authError || scriptError) && (
          <div className="google-signin-error" role="alert">
            <span>{authError || scriptError}</span>
            {authError === 'Could not reach the sign-in service. Retry when your connection is back.' && (
              <button type="button" className="login-button google-signin-retry" onClick={retrySession}>
                Retry connection
              </button>
            )}
          </div>
        )}
        <p className="google-signin-footnote">Only approved Google accounts can access this site.</p>
      </section>
    </main>
  )
}
