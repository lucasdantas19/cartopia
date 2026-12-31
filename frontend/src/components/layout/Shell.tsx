import type { ReactNode } from 'react'
import { InstallAppPrompt } from './InstallAppPrompt'
import { getAuthToken } from '../../services/api'

interface ShellProps {
  navigation?: ReactNode
  children: ReactNode
  eyebrow?: string | null
  onHome: () => void
  onPrivacy: () => void
  onAccount?: () => void
}

export function Shell({ navigation, children, eyebrow = 'Cartas que atravessam mundos', onHome, onPrivacy, onAccount }: ShellProps) {
  const signedIn = Boolean(getAuthToken())

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="brand" type="button" onClick={onHome} aria-label="Voltar para o início">
          <img className="brand-logo" src="/brand/logo-horizontal.svg" alt="Cartopia" />
        </button>
        {navigation ?? (
          <span className="topbar-note">
            <span className="topbar-route" aria-hidden="true"><i /><b>· · ·</b><i /></span>
            Cada mensagem, uma aventura.
          </span>
        )}
        {onAccount && (
          <button className="account-link" type="button" onClick={onAccount}>
            <span className="account-link-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <circle cx="12" cy="8" r="3.5" />
                <path d="M5 21v-2a7 7 0 0 1 14 0v2" />
              </svg>
            </span>
            <span>{signedIn ? 'Minha conta' : 'Entrar'}</span>
          </button>
        )}
      </header>
      <main className="page-content">
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        {children}
      </main>
      <InstallAppPrompt />
      <footer>
        Feito para transformar carinho em caminho.{' '}
        <a className="footer-link" href="/privacidade" onClick={(event) => { event.preventDefault(); onPrivacy() }}>
          Política de Privacidade
        </a>
      </footer>
    </div>
  )
}
