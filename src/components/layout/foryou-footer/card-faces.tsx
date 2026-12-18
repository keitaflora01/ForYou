import type { CardKind } from "./pile-data"

const HAND = { fontFamily: "var(--font-gochi), 'Comic Sans MS', cursive" }

function Balloon() {
  return (
    <svg viewBox="0 0 200 320" aria-hidden="true">
      <rect width="200" height="320" fill="#fff" />
      <ellipse cx="100" cy="120" rx="46" ry="56" fill="#C8102E" />
      <path d="M93 174 L100 184 L107 174 Z" fill="#C8102E" />
      <path d="M100 184 C90 210 112 228 100 258" fill="none" stroke="#7A6D71" strokeWidth="2" strokeLinecap="round" />
      <path d="M82 92 C84 80 94 72 104 72" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".5" />
      <g fill="#C8102E" opacity=".9">
        <circle cx="40" cy="60" r="4" />
        <circle cx="162" cy="86" r="3" />
        <rect x="152" y="196" width="8" height="8" transform="rotate(25 156 200)" />
        <circle cx="48" cy="210" r="3" />
      </g>
      <text x="100" y="292" textAnchor="middle" fontSize="22" fill="#1F1417" style={HAND}>Happy birthday</text>
    </svg>
  )
}

function Heart() {
  return (
    <svg viewBox="0 0 200 320" aria-hidden="true">
      <rect width="200" height="320" fill="#FDECEF" />
      <path d="M100 215 C28 160 30 80 78 80 C92 80 100 90 100 100 C100 90 108 80 122 80 C170 80 172 160 100 215 Z" fill="#C8102E" />
      <path d="M62 104 C66 94 76 90 84 92" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".45" />
      <text x="100" y="272" textAnchor="middle" fontSize="28" fill="#9E0B23" style={HAND}>Thank you</text>
    </svg>
  )
}

function Note({ lines }: { lines: string[] }) {
  return (
    <>
      <span className="fy-holes" aria-hidden="true">
        {Array.from({ length: 9 }, (_, k) => (
          <i key={k} />
        ))}
      </span>
      <span className="fy-hand" aria-hidden="true">
        {lines.map((l, k) => (
          <span key={k}>{l}</span>
        ))}
      </span>
    </>
  )
}

function Sketch() {
  return (
    <svg viewBox="0 0 200 320" aria-hidden="true">
      <rect width="200" height="320" fill="#1F1417" />
      <g fill="none" stroke="#F3E9EB" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" opacity=".9">
        <path d="M22 26 L176 24 L178 128 L24 130 Z" />
        <path d="M22 40 L177 38" />
        <circle cx="31" cy="32" r="2" />
        <circle cx="39" cy="32" r="2" />
        <path d="M38 62 L118 60 M38 74 L96 73" strokeWidth="3.4" />
        <path d="M38 96 L72 95 L72 110 L38 111 Z" />
        <path d="M128 58 L164 57 L165 116 L130 117 Z M130 117 L164 58" />
        <rect x="58" y="206" width="84" height="64" rx="4" />
        <path d="M58 226 L142 226 M100 206 L100 270" />
        <path d="M100 206 C86 184 70 196 84 206 M100 206 C114 184 130 196 116 206" />
      </g>
      <text x="100" y="304" textAnchor="middle" fontSize="16" fill="#F3E9EB" style={HAND}>card editor</text>
    </svg>
  )
}

function Rings() {
  return (
    <svg viewBox="0 0 200 320" aria-hidden="true">
      <rect width="200" height="320" fill="#fff" />
      <g fill="none" stroke="#C8102E" strokeWidth="9">
        <circle cx="80" cy="130" r="38" />
        <circle cx="122" cy="130" r="38" />
      </g>
      <path d="M100 100 L106 92 L112 100 L106 108 Z" fill="#C8102E" />
      <path d="M62 250 L138 250" stroke="#F1D9DE" strokeWidth="2" />
      <text x="100" y="286" textAnchor="middle" fontSize="26" fill="#1F1417" style={HAND}>Forever yours</text>
    </svg>
  )
}

function Snow() {
  const arm = (a: number) => (
    <g key={a} transform={`rotate(${a} 100 120)`}>
      <path d="M100 120 L100 70" />
      <path d="M100 90 L88 80 M100 90 L112 80" />
    </g>
  )
  return (
    <svg viewBox="0 0 200 320" aria-hidden="true">
      <rect width="200" height="320" fill="#FDECEF" />
      <g fill="none" stroke="#C8102E" strokeWidth="3.4" strokeLinecap="round">
        {[0, 60, 120, 180, 240, 300].map(arm)}
      </g>
      <g fill="#C8102E">
        <circle cx="36" cy="40" r="3" />
        <circle cx="168" cy="52" r="2.5" />
        <circle cx="160" cy="210" r="3" />
        <circle cx="38" cy="214" r="2.5" />
      </g>
      <text x="100" y="268" textAnchor="middle" fontSize="22" fill="#9E0B23" style={HAND}>Season’s greetings</text>
    </svg>
  )
}

export function CardFace({ kind, lines }: { kind: CardKind; lines: string[] }) {
  switch (kind) {
    case "balloon": return <Balloon />
    case "heart": return <Heart />
    case "note": return <Note lines={lines} />
    case "sketch": return <Sketch />
    case "rings": return <Rings />
    case "snow": return <Snow />
  }
}