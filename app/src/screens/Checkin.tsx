import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Btn, Opt } from '../components/ui'
import { Page } from '../components/Page'
import { markSurvey, surveyDue } from '../pilot/engine'
import { logEvent } from '../pilot/log'
import { APP_VERSION, PILOT } from '../pilot/config'

const SCALE = ['1', '2', '3', '4', '5']

function Scale({ id, label, low, high, value, onPick }: { id: string; label: string; low: string; high: string; value: string | null; onPick: (v: string) => void }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div className="small-b" id={id}>{label}</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 8 }} role="group" aria-labelledby={id}>
        {SCALE.map(v => <Opt key={v} selected={value === v} onClick={() => onPick(v)}>{v}</Opt>)}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between' }} className="cap muted"><span>{low}</span><span>{high}</span></div>
    </div>
  )
}

function Text({ id, label, value, onChange, placeholder }: { id: string; label: string; value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <label htmlFor={id} className="small-b">{label}</label>
      <div className="field">
        <textarea id={id} className="body" rows={3} maxLength={1000} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
          style={{ width: '100%', resize: 'vertical', cursor: 'text' }} />
      </div>
    </div>
  )
}

//product-testing check-in on day 3 and then weekly: four short questions about how Recall is going, sent to the private Sheet without a name or email
export function CheckinScreen() {
  const nav = useNavigate()
  const day = surveyDue()
  const [useful, setUseful] = useState<string | null>(null)
  const [keep, setKeep] = useState<string | null>(null)
  const [best, setBest] = useState('')
  const [change, setChange] = useState('')
  const [sent, setSent] = useState(false)
  const app = PILOT ? APP_VERSION : 'main'

  if (sent || day === null) {
    return (
      <Page title="Thank you" subtitle="Your check-in is on its way." back="/today" bottom={<Btn onClick={() => nav('/today')}>Back to today</Btn>}>
        <p className="body">I read every answer. The next check-in comes in about a week.</p>
      </Page>
    )
  }
  const ready = Boolean(useful && keep)
  return (
    <Page title="Quick check-in" subtitle="Four quick questions, about a minute." back="/today"
      bottom={
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <Btn off={!ready} onClick={() => {
            if (!ready) return
            logEvent('weekly_checkin', { day, useful: useful!, keep_using: keep!, most_useful: best.trim(), change_first: change.trim(), app })
            markSurvey(day); setSent(true)
          }}>Send</Btn>
          <Btn className="btn-soft" onClick={() => { logEvent('weekly_checkin_skipped', { day, app }); markSurvey(day); nav('/today') }}>Skip for now</Btn>
        </div>
      }>
      <Scale id="q-useful" label="How useful has Recall been so far?" low="Not useful" high="Very useful" value={useful} onPick={setUseful} />
      <Scale id="q-keep" label="How likely are you to keep using it?" low="Not likely" high="Very likely" value={keep} onPick={setKeep} />
      <Text id="q-best" label="What has been most useful? (optional)" value={best} onChange={setBest} placeholder="A screen, a question, a habit it gave you" />
      <Text id="q-change" label="What should I change first? (optional)" value={change} onChange={setChange} placeholder="Anything that got in your way" />
      <p className="small muted">This sends your answers and your study code. It never includes your name or email.</p>
    </Page>
  )
}
