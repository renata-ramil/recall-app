import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { logOut } from '../auth/account'
import { fieldById } from '../content/fields'
import { streak } from '../pilot/engine'
import { Icon } from './Visuals'

const MAIN: Array<[string, string, string]> = [['/today', 'Today', 'today'], ['/skills', 'Skills', 'skills'], ['/progress', 'Progress', 'progress'], ['/profile', 'Profile', 'profile']]
const MORE: Array<[string, string, string]> = [['/account', 'Account', 'account'], ['/fields', 'Fields', 'fields'], ['/security', 'Security and data', 'security'], ['/help', 'Help', 'help']]

//laptop-width navigation: shown beside the app from 960px, hidden on phones where the bottom tabs are used
export function Sidebar() {
  const nav = useNavigate()
  const loc = useLocation()
  const { account, refresh } = useAuth()
  const on = (p: string) => loc.pathname === p || (p !== '/today' && loc.pathname.startsWith(p + '/'))
  const item = ([p, label, icon]: [string, string, string]) => (
    <button key={p} type="button" className={`side-link${on(p) ? ' on' : ''}`} aria-current={on(p) ? 'page' : undefined} onClick={() => nav(p)}>
      <Icon name={icon} /><span>{label}</span>
    </button>
  )
  const days = streak()
  return (
    <aside className="sidebar" aria-label="Main">
      <div className="side-brand">
        <span className="side-logo" aria-hidden="true"><i /><i /><i /><i /></span>
        <span className="h2">Recall</span>
      </div>
      <nav className="side-group">{MAIN.map(item)}</nav>
      <div className="side-streak">
        <span className="num-l">{days}</span>
        <span className="small">{days === 1 ? 'day streak' : 'day streak'}</span>
      </div>
      <nav className="side-group side-more">{MORE.map(item)}</nav>
      <div style={{ flex: 1 }} />
      <button type="button" className="side-link" onClick={() => nav(`/feedback?from=${encodeURIComponent(loc.pathname)}`)}><Icon name="feedback" /><span>Send feedback</span></button>
      {account && (
        <div className="side-me">
          <span className="side-avatar" aria-hidden="true">{account.name.slice(0, 1).toUpperCase()}</span>
          <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1 }}>
            <span className="small-b" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{account.name}</span>
            <span className="cap muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{fieldById(account.field)?.name ?? account.email}</span>
          </span>
          <button type="button" className="icon-btn" aria-label="Log out" title="Log out" onClick={() => { logOut(); refresh(); nav('/') }}><Icon name="logout" /></button>
        </div>
      )}
    </aside>
  )
}
