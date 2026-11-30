import { FADE_THRESHOLD } from '../api'

const CEILING = 0.918

//one skill's memory: the decay since it was last used (solid line), today (dot) and where it is heading (dashed), with the fade line marked
export function FadeCurve({ recall, halfLife, width = 120, height = 40, onDark }: { recall: number; halfLife: number; width?: number; height?: number; onDark?: boolean }) {
  const h = Math.max(0.5, halfLife || 1)
  const r0 = Math.min(CEILING, Math.max(0.02, recall))
  const gap = Math.min(365, h * Math.log2(CEILING / r0))
  const ahead = Math.max(7, Math.min(90, Math.max(gap, h) * 0.5))
  const pad = 4
  const x = (d: number) => pad + ((d + gap) / (gap + ahead)) * (width - pad * 2)
  const y = (r: number) => pad + (1 - r) * (height - pad * 2)
  const r = (d: number) => CEILING * Math.pow(2, -(d + gap) / h)
  const path = (from: number, to: number) => Array.from({ length: 25 }, (_, i) => from + ((to - from) * i) / 24)
    .map((d, i) => `${i ? 'L' : 'M'}${x(d).toFixed(1)},${y(r(d)).toFixed(1)}`).join('')
  const past = path(-gap, 0)
  const future = path(0, ahead)
  const ink = onDark ? 'var(--on-navy)' : 'var(--curve-ink)'
  const area = `${past}L${x(0).toFixed(1)},${height - pad}L${x(-gap).toFixed(1)},${height - pad}Z`
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" style={{ flex: 'none', display: 'block' }}>
      <path d={area} fill={onDark ? 'rgba(255,255,255,0.12)' : 'var(--curve-fill)'} />
      <line x1={pad} x2={width - pad} y1={y(FADE_THRESHOLD)} y2={y(FADE_THRESHOLD)} stroke="var(--ochre-d)" strokeWidth="1.25" strokeDasharray="2 3" />
      <path d={past} fill="none" stroke={ink} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d={future} fill="none" stroke={ink} strokeOpacity="0.45" strokeWidth="2" strokeDasharray="3 3" strokeLinecap="round" />
      <circle cx={x(0)} cy={y(r0)} r="3.5" fill={r0 < FADE_THRESHOLD ? 'var(--ochre-d)' : ink} stroke="var(--paper)" strokeWidth="1.5" />
    </svg>
  )
}

//share of job postings that ask for a skill, as a short bar with the number
export function ShareBar({ pct, label = 'of postings' }: { pct: number; label?: string }) {
  return (
    <span style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 'none' }}>
      <span style={{ width: 64, height: 6, borderRadius: 3, background: 'var(--track)', overflow: 'hidden', flex: 'none' }}>
        <span style={{ display: 'block', height: '100%', width: `${Math.min(100, pct)}%`, background: 'var(--curve-ink)', borderRadius: 3 }} />
      </span>
      <span className="cap" style={{ whiteSpace: 'nowrap' }}>{pct}% {label}</span>
    </span>
  )
}

const paths: Record<string, string> = {
  today: 'M4 11.5L12 4l8 7.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z',
  skills: 'M4 19V9m5.33 10V5m5.34 14v-7M20 19v-4',
  progress: 'M4 17l5-5 4 3 7-8M15 7h5v5',
  profile: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-7.5 8.5c.8-3.4 3.9-5.5 7.5-5.5s6.7 2.1 7.5 5.5',
  feedback: 'M5 5h14a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-8l-4.5 3.5V17H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z',
  account: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-7.5 8.5c.8-3.4 3.9-5.5 7.5-5.5s6.7 2.1 7.5 5.5',
  fields: 'M4 6h16M4 12h16M4 18h10',
  security: 'M12 3l7.5 3v5.5c0 4.6-3.2 8.3-7.5 9.5-4.3-1.2-7.5-4.9-7.5-9.5V6z',
  help: 'M9.2 9.2a2.9 2.9 0 1 1 4 2.7c-.8.4-1.2 1-1.2 1.8v.6M12 17.5v.1M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
  logout: 'M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l4-4-4-4M14 12H4',
  doc: 'M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zm7 0v5h5',
}

//one stroke icon set for navigation and profile rows
export function Icon({ name, size = 20 }: { name: keyof typeof paths | string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none' }}>
      <path d={paths[name] ?? paths.doc} />
    </svg>
  )
}
