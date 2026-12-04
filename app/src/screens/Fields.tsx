import { useNavigate } from 'react-router-dom'
import { Btn } from '../components/ui'
import { Page } from '../components/Page'
import { FIELDS, type Field } from '../content/fields'
import { updateAccount } from '../auth/account'
import { useAuth } from '../auth/AuthContext'

function FieldCard({ f, current, onStart }: { f: Field; current: boolean; onStart: () => void }) {
  return (
    <div style={{ background: current ? 'var(--mist)' : 'var(--paper-2)', borderRadius: 24, padding: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <h2 className="title">{f.name}</h2>
        {f.jobData && <span className="cap" style={{ background: 'var(--mint)', borderRadius: 999, padding: '4px 10px', whiteSpace: 'nowrap' }}>Job postings</span>}
      </div>
      <p className="small muted">{f.blurb}</p>
      <p className="small">{f.skills.join(' · ')}</p>
      <p className="cap muted">For {f.roles.join(', ')}</p>
      <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
        <Btn style={{ height: 44 }} className={current ? 'btn-soft' : undefined} onClick={onStart}>{current ? 'Your field' : 'Choose this field'}</Btn>
      </div>
    </div>
  )
}

//onboarding: choose a field before the setup questions
export function FieldPicker() {
  const nav = useNavigate()
  const { account, refresh } = useAuth()
  const choose = (f: Field) => { if (account) { updateAccount(account.id, { field: f.id }); refresh() } nav('/setup/survey') }
  return (
    <Page title="Choose your field" subtitle={account ? `Welcome, ${account.name}. Pick what you studied.` : 'Pick what you studied.'} back="/">
      {FIELDS.map(f => <FieldCard key={f.id} f={f} current={account?.field === f.id} onStart={() => choose(f)} />)}
      <p className="small muted">Data science skills are ranked by real job postings. In the other fields, skills are ranked by how faded they are.</p>
    </Page>
  )
}

//Profile, Fields: the same list, with the person's field marked; switching field starts a new setup for it
export function FieldsScreen() {
  const nav = useNavigate()
  const { account, refresh } = useAuth()
  const choose = (f: Field) => {
    if (!account || account.field === f.id) return
    updateAccount(account.id, { field: f.id }); refresh(); nav('/setup/survey')
  }
  return (
    <Page title="Fields" subtitle="What Recall covers today. Switching field starts a short setup for it; your practice in other fields is kept.">
      {FIELDS.map(f => <FieldCard key={f.id} f={f} current={account?.field === f.id} onStart={() => choose(f)} />)}
    </Page>
  )
}
