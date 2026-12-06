import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Btn } from '../components/ui'
import { PILOT } from '../pilot/config'
import { logEvent } from '../pilot/log'
import { hasJobData } from '../api'

const SEEN_KEY = 'recall.tour.seen'
export function tourSeen(): boolean {
  try { return localStorage.getItem(SEEN_KEY) === '1' } catch { return true }
}
function markSeen() {
  try { localStorage.setItem(SEEN_KEY, '1') } catch { /* ignore */ }
}

//a short optional tour: how Recall picks skills, what the labels mean, and where to look
function cards(): { title: string; body: string[]; fill: string }[] {
  return [
    {
      title: 'How Recall picks today\'s skills',
      fill: 'var(--sky)',
      body: [
        'Each skill has a memory estimate from your own answers. When it drops low enough, the skill is due.',
        hasJobData()
          ? 'Due skills come first, then the ones asked for most in job postings for your roles.'
          : 'Due skills come first, then the ones most likely to be fading.',
        'Every skill on Today has a line saying why it is there.',
      ],
    },
    {
      title: 'What the labels mean',
      fill: 'var(--mint)',
      body: [
        'New: you have not practiced it yet.',
        'Solid: you got it right recently.',
        'Fading soon: it is due within a day.',
        'Faded: you missed it, or it has been a while. It comes back the next day.',
      ],
    },
    {
      title: 'How to use it',
      fill: 'var(--sand)',
      body: [
        'Pick "I\'m sure" or "Not sure" before you answer. It shows where you feel sure but are wrong.',
        'Skills tab: switch to "Weakest first" to see what you miss most.',
        'Nothing due, or want more? Tap "Practice anyway".',
        'Something confusing? "Send feedback" is on every screen.',
      ],
    },
  ]
}

export function TourScreen() {
  const nav = useNavigate()
  const [params] = useSearchParams()
  const [i, setI] = useState(0)
  const all = cards()
  const c = all[i]
  const last = i === all.length - 1
  const close = (how: 'done' | 'skip') => {
    markSeen()
    if (PILOT) logEvent('tour', { how, card: i + 1 })
    nav(params.get('back') ?? '/today', { replace: true })
  }
  return (
    <div className="screen">
      <div className="safe-top" style={{ padding: '48px 24px 0 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span className="small muted">{i + 1} of {all.length}</span>
        <button type="button" className="small-b" onClick={() => close('skip')} style={{ padding: '8px 4px' }}>Skip</button>
      </div>
      <div style={{ flex: 1, minHeight: 0, padding: '16px 24px 0 24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ background: c.fill, borderRadius: 32, padding: 24, display: 'flex', flexDirection: 'column', gap: 12 }} aria-live="polite">
          <h1 className="h1">{c.title}</h1>
          {c.body.map(t => <p key={t} className="body">{t}</p>)}
        </div>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 8 }} aria-hidden="true">
          {all.map((_, k) => <i key={k} style={{ width: 8, height: 8, borderRadius: 4, background: k === i ? 'var(--navy)' : 'var(--cream-2-d)' }} />)}
        </div>
      </div>
      <div className="safe-bottom" style={{ padding: '16px 24px 24px 24px', display: 'flex', gap: 8 }}>
        {i > 0 && <Btn cream onClick={() => setI(i - 1)}>Back</Btn>}
        <Btn onClick={() => (last ? close('done') : setI(i + 1))}>{last ? 'Got it' : 'Next'}</Btn>
      </div>
    </div>
  )
}
