type IllustrationKind = 'mailbox' | 'courier' | 'letter' | 'agenda'

interface AccountShortcutIllustrationProps {
  kind: IllustrationKind
}

export function AccountShortcutIllustration({ kind }: AccountShortcutIllustrationProps) {
  if (kind === 'agenda') {
    return (
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <rect x="13" y="7" width="41" height="50" rx="6" fill="#bd99ff" stroke="#452368" strokeWidth="2.5" />
        <path d="M8 20h10M8 32h10M8 44h10" stroke="#452368" strokeWidth="4" strokeLinecap="round" />
        <circle cx="35" cy="25" r="7" fill="#fffcf4" />
        <path d="M23 45a12 11 0 0 1 24 0Z" fill="#fffcf4" />
      </svg>
    )
  }

  if (kind === 'mailbox') {
    return (
      <svg viewBox="0 0 64 64" role="img" aria-label="Caixa postal com cartas">
        <path d="M11 28a7 7 0 0 1 7-7h28a7 7 0 0 1 7 7v24H11V28Z" fill="#f3e8d8" stroke="#203844" strokeWidth="2.4" />
        <path d="M14 31h36v21H14z" fill="#e8b875" stroke="#203844" strokeWidth="2.2" />
        <path d="M19 20V13a3 3 0 0 1 3-3h19a3 3 0 0 1 3 3v13" fill="#fffaf0" stroke="#203844" strokeWidth="2.2" strokeLinejoin="round" />
        <path d="m20 15 11 8 11-8" fill="none" stroke="#be5b43" strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M30 52v7m-8 0h16" stroke="#203844" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="45" cy="34" r="2" fill="#be5b43" />
      </svg>
    )
  }

  if (kind === 'courier') {
    return (
      <svg viewBox="0 0 64 64" role="img" aria-label="Entregador de cartas em uma bicicleta">
        <circle cx="17" cy="47" r="9" fill="#fffaf0" stroke="#203844" strokeWidth="2.4" />
        <circle cx="48" cy="47" r="9" fill="#fffaf0" stroke="#203844" strokeWidth="2.4" />
        <path d="m17 47 10-17 11 17H17l8-12h16l7 12m-20-17h8" fill="none" stroke="#be5b43" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="m28 17 9 1 5 8-9 4-7-5 2-8Z" fill="#e8b875" stroke="#203844" strokeWidth="2.2" strokeLinejoin="round" />
        <circle cx="28" cy="13" r="5" fill="#f0c9a7" stroke="#203844" strokeWidth="2" />
        <path d="m28 20-4 10m13-11 7 9m-17-3 9 5" fill="none" stroke="#203844" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M39 16h12v11H39z" fill="#f0ecfa" stroke="#203844" strokeWidth="2" />
        <path d="m41 19 4 3 4-3" fill="none" stroke="#be5b43" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
    )
  }

  return (
    <svg viewBox="0 0 64 64" role="img" aria-label="Papel, lápis e símbolo de adição">
      <path d="M15 11h28l8 8v35H15z" fill="#fffaf0" stroke="#203844" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M43 11v9h8" fill="#f0ecfa" stroke="#203844" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M22 29h19M22 36h13" stroke="#d9cfc0" strokeWidth="2.4" strokeLinecap="round" />
      <path d="m36 42 11-11 5 5-11 11-7 2 2-7Z" fill="#e8b875" stroke="#203844" strokeWidth="2" strokeLinejoin="round" />
      <path d="m44 34 5 5" stroke="#be5b43" strokeWidth="1.8" />
      <circle cx="17" cy="48" r="9" fill="#be5b43" stroke="#fffaf0" strokeWidth="2" />
      <path d="M17 43v10m-5-5h10" stroke="#fffaf0" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  )
}
