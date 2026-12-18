function Snowman() {
  return (
    <svg className="fy-snowman" viewBox="0 0 100 100" aria-hidden="true">
      {/* bras (✏️ MODIFIÉ : currentColor = même couleur que les lettres) */}
      <g stroke="currentColor" strokeWidth="5" strokeLinecap="round" fill="none">
        <path d="M6 54 L-18 36 M-12 41 L-20 30" />
        <path d="M94 54 L118 36 M112 41 L120 30" />
      </g>

      {/* corps (✏️ MODIFIÉ : stroke="currentColor") */}
      <circle cx="50" cy="50" r="43" fill="#fff" stroke="currentColor" strokeWidth="14" />
      <circle cx="50" cy="66" r="4.5" fill="#1F1417" />
      <circle cx="50" cy="84" r="4.5" fill="#1F1417" />

      {/* tête (✏️ MODIFIÉ : stroke="currentColor") */}
      <circle cx="50" cy="-12" r="26" fill="#fff" stroke="currentColor" strokeWidth="12" />
      <circle cx="41" cy="-17" r="3.2" fill="#1F1417" />
      <circle cx="59" cy="-17" r="3.2" fill="#1F1417" />
      <path d="M50 -9 L72 -4 L50 -1 Z" fill="#F28C28" />
      <g fill="#1F1417">
        <circle cx="36" cy="-2" r="1.8" />
        <circle cx="42" cy="3" r="1.8" />
        <circle cx="50" cy="5" r="1.8" />
        <circle cx="58" cy="3" r="1.8" />
        <circle cx="64" cy="-2" r="1.8" />
      </g>

      {/* écharpe */}
      <path d="M22 22 Q50 36 78 22 L80 38 Q50 52 20 38 Z" fill="#C8102E" />
      <path d="M62 42 L78 40 L84 78 L66 76 Z" fill="#C8102E" />

      {/* chapeau (✏️ MODIFIÉ : bande en currentColor) */}
      <g className="fy-hat">
        <rect x="14" y="-54" width="72" height="9" rx="2" fill="#1F1417" />
        <rect x="28" y="-94" width="44" height="42" rx="2" fill="#1F1417" />
        <rect x="28" y="-62" width="44" height="8" fill="currentColor" />
      </g>
    </svg>
  )
}

export function Wordmark() {
  return (
    <div className="fy-word" role="img" aria-label="foryou">
      <span aria-hidden="true">f</span>
      <Snowman />
      <span aria-hidden="true">ryou</span>
    </div>
  )
}