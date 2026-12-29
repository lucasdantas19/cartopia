type JourneyKind = 'direct' | 'adventure' | 'real' | 'playful' | 'open' | 'password' | 'hangman'

interface JourneyChoiceCardProps {
  name: string
  kind: JourneyKind
  title: string
  description: string
  selected: boolean
  onSelect: () => void
}

function JourneyIllustration({ kind }: { kind: JourneyKind }) {
  return (
    <svg
      className="journey-mode-card-illustration"
      viewBox="0 0 180 100"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <ellipse cx="90" cy="52" rx="73" ry="40" fill="#efe6fc" />
      {kind === 'direct' && (
        <>
          <path d="M17 73h145" stroke="#e4d7f4" strokeWidth="2" strokeLinecap="round" />
          <path d="M26 63c30 0 70 0 119-21" stroke="#8062b8" strokeWidth="2.5" strokeDasharray="4 5" strokeLinecap="round" />
          <circle cx="26" cy="63" r="5" fill="#fff" stroke="#8d65c9" strokeWidth="2" />
          <path d="m141 37 9 3-5 8" stroke="#8062b8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <g transform="translate(50 31) rotate(-8)">
            <rect width="52" height="35" rx="6" fill="#fffaf2" stroke="#7950b7" strokeWidth="2" />
            <path d="m2 6 24 17L50 6" stroke="#7950b7" strokeWidth="2" strokeLinejoin="round" />
            <path d="m3 32 15-15m31 15L34 17" stroke="#d2bde8" strokeWidth="1.5" />
            <circle cx="26" cy="23" r="4" fill="#e69391" />
          </g>
          <g transform="translate(143 29)">
            <path d="M0 0c-9 0-15 6-15 14 0 10 15 22 15 22S15 24 15 14C15 6 9 0 0 0Z" fill="#a78adc" stroke="#7950b7" strokeWidth="2" />
            <circle cy="13" r="5" fill="#fff" />
          </g>
        </>
      )}
      {kind === 'adventure' && (
        <>
          <path d="m24 31 42-11 45 11 46-11v58l-46 10-45-10-42 10Z" fill="#fff9ee" stroke="#bca4d9" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M66 20v58m45-47v57" stroke="#dcc8e9" strokeWidth="1.5" />
          <path d="M40 73C31 40 68 51 78 62s33 1 37-15 16-19 26-10" stroke="#8f63c9" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="4 4" />
          <circle cx="40" cy="73" r="5" fill="#fff" stroke="#8f63c9" strokeWidth="2" />
          <circle cx="79" cy="62" r="5" fill="#f8c9b6" stroke="#b87c92" strokeWidth="2" />
          <circle cx="115" cy="47" r="5" fill="#d4c3ee" stroke="#8f63c9" strokeWidth="2" />
          <path d="m141 24 3 8 9 1-7 5 2 9-7-5-7 5 2-9-7-5 9-1Z" fill="#f5cf87" stroke="#b98d4d" strokeWidth="1.5" />
          <g transform="translate(67 23) rotate(-7)">
            <rect width="35" height="24" rx="4" fill="#fff" stroke="#7950b7" strokeWidth="1.7" />
            <path d="m2 4 15.5 12L33 4" stroke="#7950b7" strokeWidth="1.7" strokeLinejoin="round" />
            <circle cx="17.5" cy="16" r="2.5" fill="#e69391" />
          </g>
        </>
      )}
      {kind === 'real' && (
        <>
          <rect x="29" y="19" width="122" height="65" rx="9" fill="#fffaf2" stroke="#c7b2df" strokeWidth="1.8" />
          <path d="M40 31h99v43H40Z" fill="#e9e0f2" />
          <path d="M40 49h99M63 31v43M115 31v43M40 67l99-27" stroke="#fffaf2" strokeWidth="6" strokeLinecap="round" />
          <path d="M46 61h17V50H46Zm70-26h17v12h-17Z" fill="#c9ddc9" />
          <path d="M47 40h15m58 19h14" stroke="#b89ad7" strokeWidth="4" strokeLinecap="round" />
          <path d="M90 15c-13 0-23 9-23 21 0 17 23 35 23 35s23-18 23-35c0-12-10-21-23-21Z" fill="#9671ce" stroke="#7950b7" strokeWidth="2" />
          <circle cx="90" cy="36" r="8" fill="#fff" />
          <ellipse cx="90" cy="75" rx="14" ry="3" fill="#b8a3d5" opacity=".45" />
        </>
      )}
      {kind === 'playful' && (
        <>
          <path d="M20 80c9-25 22-42 43-44 13-2 22 12 36 10 12-2 18-17 37-17 15 0 23 17 28 51Z" fill="#d9c7f1" />
          <path d="m23 80 37-41 28 41" fill="#ac98df" stroke="#9681cc" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="m48 53 12-14 12 14-7-3-5 4-6-4Z" fill="#fffaf2" />
          <path d="m79 80 35-49 45 49" fill="#b9d4cb" stroke="#a4c0b8" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="m103 46 11-15 13 15-7-3-6 4-5-4Z" fill="#fffaf2" />
          <path d="M54 84c14-9 39-7 44-17 5-9-19-5-20-12" stroke="#fffaf2" strokeWidth="5" strokeLinecap="round" />
          <path d="M139 18a13 13 0 1 0 12 18 12 12 0 0 1-12-18Z" fill="#f8d58e" />
          <path d="m39 21 2 5 6 2-6 2-2 5-2-5-6-2 6-2Zm55-9 1.5 4.5L100 18l-4.5 1.5L94 24l-1.5-4.5L88 18l4.5-1.5Z" fill="#e6b66b" />
          <circle cx="70" cy="24" r="2" fill="#fff" />
          <circle cx="125" cy="13" r="2" fill="#fff" />
        </>
      )}
      {kind === 'open' && (
        <>
          <ellipse cx="90" cy="77" rx="53" ry="8" fill="#d9c8eb" opacity=".55" />
          <path d="M43 43h94v40H43Z" fill="#fffaf2" stroke="#7950b7" strokeWidth="2" />
          <path d="m44 44 46 29 46-29" fill="#f3eafc" stroke="#7950b7" strokeWidth="2" strokeLinejoin="round" />
          <path d="M44 82 76 57m61 25L105 57" stroke="#bda6da" strokeWidth="2" strokeLinecap="round" />
          <path d="M64 42V31a10 10 0 0 1 10-10h32a10 10 0 0 1 10 10v11" fill="#fff" stroke="#7950b7" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="90" cy="65" r="7" fill="#e69391" />
          <path d="m143 24 2 5 5 2-5 2-2 5-2-5-5-2 5-2Zm-95 4 1.5 3.5L53 33l-3.5 1.5L48 38l-1.5-3.5L43 33l3.5-1.5Z" fill="#e6b66b" />
        </>
      )}
      {kind === 'password' && (
        <>
          <ellipse cx="90" cy="79" rx="42" ry="7" fill="#d9c8eb" opacity=".55" />
          <path d="M66 48V37a24 24 0 0 1 48 0v11" stroke="#7950b7" strokeWidth="7" strokeLinecap="round" />
          <rect x="49" y="44" width="82" height="44" rx="9" fill="#fffaf2" stroke="#7950b7" strokeWidth="2.5" />
          <circle cx="90" cy="63" r="6" fill="#9671ce" />
          <path d="M90 68v9" stroke="#9671ce" strokeWidth="4" strokeLinecap="round" />
          <circle cx="46" cy="28" r="3" fill="#e6b66b" />
          <circle cx="136" cy="31" r="3" fill="#e6b66b" />
          <path d="m139 59 2 4 4 1.5-4 1.5-2 4-1.5-4-4-1.5 4-1.5Z" fill="#d1bce8" />
        </>
      )}
      {kind === 'hangman' && (
        <>
          <path d="M53 82h74M64 78V26h38m0 0v12" stroke="#7950b7" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M102 40a12 12 0 1 1 24 0v8" stroke="#b8798a" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="114" cy="53" r="8" fill="#f8d6bf" stroke="#b8798a" strokeWidth="2" />
          <path d="m114 61-1 18m0-12-10 7m10-7 10 7" stroke="#b8798a" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M71 84h10m6 0h10m6 0h10" stroke="#7950b7" strokeWidth="2.5" strokeLinecap="round" />
          <path d="m42 33 2 5 5 2-5 2-2 5-2-5-5-2 5-2Zm103 22 1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5Z" fill="#e6b66b" />
        </>
      )}
    </svg>
  )
}

export function JourneyChoiceCard({
  name,
  kind,
  title,
  description,
  selected,
  onSelect,
}: JourneyChoiceCardProps) {
  return (
    <label className={`journey-choice-option journey-mode-card${selected ? ' selected' : ''}`}>
      <input
        type="radio"
        name={name}
        checked={selected}
        onChange={onSelect}
      />
      <span className="journey-mode-card-indicator" aria-hidden="true">
        {selected && (
          <svg viewBox="0 0 20 20" fill="none">
            <path d="m5 10 3 3 7-7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </span>
      <JourneyIllustration kind={kind} />
      <span className="journey-mode-card-copy">
        <strong>{title}</strong>
        <small>{description}</small>
      </span>
    </label>
  )
}
