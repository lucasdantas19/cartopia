import { useRef } from 'react'
import { accountSections, type AccountSection } from '../../utils/accountNavigation'

const destinations = {
  overview: ['Início', 'M3 10 12 3l9 7v11h-6v-7H9v7H3Z'],
  letters: ['Cartas', 'M2 5h20v14H2ZM2 5l10 8L22 5'],
  sent: ['Envios', 'M2 10 22 2l-8 20-3-9ZM11 13 22 2'],
  addressBook: ['Agenda', 'M5 3h15v18H5ZM3 7h4M3 12h4M3 17h4M10 8h6'],
  tracked: ['Acompanhamentos', 'M4 19h16M12 16s6-6 6-9a6 6 0 0 0-12 0c0 3 6 9 6 9Z'],
  profile: ['Perfil', 'M4 21a8 8 0 0 1 16 0M8 7a4 4 0 1 0 8 0 4 4 0 1 0-8 0'],
}

interface NavigationProps {
  section: AccountSection
  onNavigate: (path: string) => void
  onCreate: () => void
  ready: number
}

export function AccountNavigation({ section, onNavigate, onCreate, ready }: NavigationProps) {
  const menu = useRef<HTMLDivElement>(null)
  const extra = accountSections.filter(({ id }) => id === 'tracked' || id === 'profile')

  function link(item: typeof accountSections[number]) {
    const [label, path] = destinations[item.id]
    return (
      <a
        key={item.id}
        href={item.path}
        aria-current={section === item.id ? 'page' : undefined}
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
          event.preventDefault()
          menu.current?.hidePopover()
          onNavigate(item.path)
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d={path} />
        </svg>
        {label}
        {item.id === 'letters' && ready > 0 && <span>{ready}</span>}
      </a>
    )
  }

  return (
    <nav className="account-navigation" aria-label="Navegação da conta">
      {accountSections.filter((item) => !extra.includes(item)).map(link)}
      <div className="account-desktop-links">{extra.map(link)}</div>
      {section !== 'overview' && (
        <button className="account-create-link" type="button" onClick={onCreate}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
          Criar
        </button>
      )}
      <button
        type="button"
        popoverTarget="account-more"
        className={extra.some(({ id }) => id === section) ? 'is-current' : undefined}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 12h1m6 0h1m6 0h1" strokeWidth="4" />
        </svg>
        Mais
      </button>
      <div id="account-more" ref={menu} popover="auto">{extra.map(link)}</div>
    </nav>
  )
}
