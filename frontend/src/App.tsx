import { accountSectionFromPath, type AccountSection } from './utils/accountNavigation'
import { lazy, Suspense, useEffect, useState } from 'react'
import { accountSessionExpiredEvent, getAuthToken } from './services/api'
import type { AccessRole } from './domain/delivery/types'
import './App.css'

const CreatePage = lazy(async () => ({ default: (await import('./pages/CreatePage')).CreatePage }))
const PrivacyPageShell = lazy(async () => ({ default: (await import('./pages/PrivacyPageShell')).PrivacyPageShell }))
const TrackingPage = lazy(async () => ({ default: (await import('./pages/TrackingPage')).TrackingPage }))
const AdminPage = lazy(async () => ({ default: (await import('./pages/AdminPage')).AdminPage }))
const AuthPage = lazy(async () => ({ default: (await import('./pages/AuthPage')).AuthPage }))
const AccountPage = lazy(async () => ({ default: (await import('./pages/AccountPage')).AccountPage }))
const PublicHomePage = lazy(async () => ({ default: (await import('./pages/PublicHomePage')).PublicHomePage }))
type Route = { page: 'missing' } | { page: 'home' } | { page: 'create' } | { page: 'tracking'; publicId: string } | { page: 'privacy' } | { page: 'admin' } | { page: 'auth' } | { page: 'account'; section: AccountSection }

function routeFromLocation(): Route {
  const match = window.location.pathname.match(/^\/d\/([^/]+)$/)
  if (window.location.pathname === '/') {
    return getAuthToken()
      ? { page: 'account', section: 'overview' }
      : { page: 'home' }
  }
  if (window.location.pathname === '/criar') return { page: 'create' }
  if (window.location.pathname === '/privacidade') return { page: 'privacy' }
  if (window.location.pathname === '/admin') return { page: 'admin' }
  if (window.location.pathname === '/entrar') return { page: 'auth' }
  const accountSection = accountSectionFromPath(window.location.pathname)
  if (accountSection) return { page: 'account', section: accountSection }
  if (match) {
    try {
      return { page: 'tracking', publicId: decodeURIComponent(match[1]) }
    } catch {
      return { page: 'home' }
    }
  }
  return { page: 'missing' }
}

function navigate(path: string) {
  window.history.pushState({}, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

function redirectToLogin() {
  if (window.location.pathname === '/entrar') return
  window.history.replaceState({}, '', '/entrar')
  window.dispatchEvent(new PopStateEvent('popstate'))
}

function App() {
  const [route, setRoute] = useState<Route>(routeFromLocation)
  const [navigationVersion, setNavigationVersion] = useState(0)
  useEffect(() => {
    const onPopState = () => {
      setRoute(routeFromLocation())
      setNavigationVersion((current) => current + 1)
    }
    const onSessionExpired = () => redirectToLogin()
    window.addEventListener('popstate', onPopState)
    window.addEventListener(accountSessionExpiredEvent, onSessionExpired)
    return () => {
      window.removeEventListener('popstate', onPopState)
      window.removeEventListener(accountSessionExpiredEvent, onSessionExpired)
    }
  }, [])
  useEffect(() => {
    if (route.page === 'account' && !getAuthToken()) redirectToLogin()
  }, [route])
  const onHome = () => navigate('/')
  const onPrivacy = () => navigate('/privacidade')
  const onAccount = () => navigate(getAuthToken() ? '/conta' : '/entrar')
  return (
    <Suspense fallback={(
      <main className="app-loading" role="status" aria-live="polite" aria-label="A preparar o Cartopia">
        <img className="app-loading-logo" src="/brand/logo-horizontal.svg" alt="Cartopia" />
        <div className="app-loading-scene" aria-hidden="true">
          <span className="app-loading-route" />
          <span className="app-loading-envelope">✉</span>
          <span className="app-loading-sparkle">✦</span>
        </div>
        <p>Preparando sua próxima aventura</p>
      </main>
    )}>
      {window.location.hostname === 'staging-cartopia.ourhistory.com.br' && (
        <span
          style={{
            position: 'fixed',
            top: 'env(safe-area-inset-top, 0px)',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 30,
            padding: '0.2rem 0.75rem',
            borderRadius: '0 0 0.65rem 0.65rem',
            background: '#5423a0',
            color: '#fff',
            fontSize: '0.7rem',
            fontWeight: 700,
            lineHeight: 1.25,
            letterSpacing: '0.04em',
            pointerEvents: 'none',
          }}
        >
          Homologação
        </span>
      )}
      {route.page === 'missing' && (
        <main className="quick-letter">
          <p className="eyebrow">404 · Cartopia</p>
          <h1>Esta página saiu da rota</h1>
          <p>Se recebeu uma carta, confira se o link está completo.</p>
          <button className="button primary" onClick={onHome}>Voltar ao início</button>
        </main>
      )}
      {route.page === 'tracking' && (
        <TrackingPage
          key={`${route.publicId}:${navigationVersion}`}
          publicId={route.publicId}
          onHome={onHome}
          onPrivacy={onPrivacy}
          onCreate={() => navigate('/criar')}
        />
      )}
      {route.page === 'home' && <PublicHomePage
        onCreate={() => navigate('/criar')}
        onTrack={(publicId, token, role) => navigate(`/d/${publicId}#token=${encodeURIComponent(token)}${role === 'sender' ? '&role=sender' : ''}`)}
        onAccount={onAccount} />}
      {route.page === 'privacy' && <PrivacyPageShell onHome={onHome} onPrivacy={onPrivacy} />}
      {route.page === 'admin' && <AdminPage onHome={onHome} />}
      {route.page === 'auth' && <AuthPage
        onHome={onHome}
        onPrivacy={onPrivacy}
        onAuthenticated={() => navigate('/')} />}
      {route.page === 'account' && <AccountPage
        section={route.section}
        onNavigate={navigate}
        onHome={onHome}
        onCreate={() => navigate('/criar')}
        onPrivacy={onPrivacy}
        onLogout={() => navigate('/')}
        onTrack={(publicId, token, role, openMessage) => navigate(`/d/${publicId}${openMessage ? '?carta=1' : ''}#token=${encodeURIComponent(token)}${role === 'sender' ? '&role=sender' : ''}`)} />}
      {route.page === 'create' && <CreatePage
        onTrack={(publicId, token, role: AccessRole = 'recipient') => navigate(`/d/${publicId}#token=${encodeURIComponent(token)}${role === 'sender' ? '&role=sender' : ''}`)}
        onHome={onHome}
        onPrivacy={onPrivacy}
        onAccount={onAccount}
      />}
    </Suspense>
  )
}
export default App
