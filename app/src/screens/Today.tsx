import { tourSeen } from './Tour'
import { useAuth } from '../auth/AuthContext'
import { FeedbackPill } from './Feedback'
import { useNavigate } from 'react-router-dom'
import { api, FADE_THRESHOLD, fadeLabel, sortByPriority, skillState, stateFill, whyToday } from '../api'
import { FadeCurve } from '../components/Visuals'
import { todayKey, useStore } from '../state/store'
import { Btn, Nav } from '../components/ui'
import { PILOT } from '../pilot/config'
import { logEvent } from '../pilot/log'
import { estimateMinutes, sessionPlan } from '../pilot/session'
import { useEffect, useState } from 'react'
import { dayNumber, isPauseDay, markRestDay, nextDueInDays, pilot, streak, surveyDue } from '../pilot/engine'

function greeting(d = new Date(Date.now())): string {
  const h = d.getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

//the week strip follows the real calendar: Monday to Sunday of the current week, days before today count as done
function currentWeek(now = new Date(Date.now())) {
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i)
    const offset = i - ((now.getDay() + 6) % 7)
    //pilot: only days with a finished session count as done
    const past = pilot().doneDays.includes(dayNumber(d))
    return { date: String(d.getDate()), letter: 'MTWTFSS'[i], status: offset === 0 ? (past ? 'done' : 'today') : offset < 0 ? (past ? 'done' : 'future') : 'future' }
  })
}

export function Today() {
  const nav = useNavigate()
  const { state, resetSession, setSession } = useStore()
  const { account } = useAuth()

  const skills = sortByPriority(api.skills(state.survey.targetRoles).filter(s => state.topics[s.id]?.ticked ?? true))
  const done = state.session.completedOn === todayKey() || pilot().doneDays.includes(dayNumber())
  const [extra, setExtra] = useState(false)
  const plan = sessionPlan(state, extra)
  const sessionSkills = plan.skillIds.map(id => skills.find(s => s.id === id)).filter((s): s is NonNullable<typeof s> => Boolean(s))
  const scenario = plan.scenario
  //fade banner target: the next skill still above the threshold; one sitting at 60% today is already fading
  const soonest = skills.filter(s => s.practiced && skillState(s) !== 'faded' && s.recall > FADE_THRESHOLD && s.daysUntilFade > 0).sort((a, b) => a.daysUntilFade - b.daysUntilFade)[0]
  //same rule as the labels: only a skill marked "Fading soon" and not practiced today gets the banner
  const showCountdown = Boolean(soonest) && skillState(soonest) === 'fadingSoon' && !plan.skillIds.includes(soonest.id) && (pilot().history[soonest.id] ?? []).slice(-1)[0]?.day !== dayNumber()
  const nothingDue = !done && sessionSkills.length === 0
  //"Practice anyway": the weakest skills not practiced yet today
  const extraPlan = sessionPlan(state, true)
  const canExtra = !extra && (done || nothingDue) && extraPlan.skillIds.length > 0 && !plan.checkin && !isPauseDay()
  const dueDays = Object.entries(state.topics).filter(([, t]) => t.ticked).map(([id]) => nextDueInDays(id)).filter((d): d is number => d !== null && d > 0)
  const nextDue = dueDays.length ? Math.min(...dueDays) : null
  const minutes = estimateMinutes(plan)
  useEffect(() => { if (nothingDue) markRestDay() }, [nothingDue])
  const streakDays = streak()

  const start = () => {
    resetSession()
    if (extra) logEvent('practice_anyway', { skills: plan.skillIds.join('|') })
    setSession({ startedAt: Date.now(), planIds: plan.skillIds, planCheckin: plan.checkin, planScenarioId: plan.scenario?.id ?? null })
    nav('/session/question')
  }

  return (
    <div className="screen">
      {showCountdown ? (
        <div className="safe-top today-banner" style={{ background: 'var(--mist)', padding: '48px 24px 12px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <span className="body-b">{soonest.name} is close to fading</span>
        </div>
      ) : <div className="safe-top" style={{ paddingTop: 48 }} />}

      <div className="today-grid" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 16, padding: '16px 24px 0 24px' }}>
        <div className="today-head" style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
          <h1 className="greet">{PILOT ? greeting() : (account ? `${greeting()}, ${account.name}` : greeting())}</h1>
          <FeedbackPill />
        </div>

        <div className="today-card" style={{ background: 'var(--navy)', borderRadius: 32, padding: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className="num-xl on-dark">{sessionSkills.length}</div>
            <div style={{ flex: 1 }} className="title on-dark">{plan.checkin ? (sessionSkills.length === 1 ? 'skill in the final check' : 'skills in the final check') : extra ? (sessionSkills.length === 1 ? 'extra skill' : 'extra skills') : done ? (sessionSkills.length === 1 ? 'skill practiced today' : 'skills practiced today') : sessionSkills.length === 1 ? 'skill to practice' : 'skills to practice'}</div>
            {sessionSkills.length > 0 && !(done && !extra) && <div className="small on-dark-2">About {minutes} {minutes === 1 ? 'minute' : 'minutes'}</div>}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {sessionSkills.map(s => (
              <div key={s.id} style={{ minHeight: 44, borderRadius: 16, background: 'var(--paper)', padding: '8px 16px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <span className="body-b" style={{ flex: 1, minWidth: 0 }}>{s.name}</span>
                  {!PILOT && <span className="hide-phone"><FadeCurve recall={s.recall} halfLife={s.halfLifeDays ?? 3} width={56} height={22} /></span>}
                  <span className="small-b" style={{ background: stateFill(skillState(s)), borderRadius: 999, padding: '2px 10px', whiteSpace: 'nowrap' }}>{fadeLabel(s)}</span>
                </div>
                {/* why this skill today: its state and how often postings for the person's roles ask for it */}
                <span className="cap muted">{whyToday(s, state.survey.targetRoles)}</span>
              </div>
            ))}
          </div>
          {scenario && (
            <div style={{ borderRadius: 16, background: 'var(--sand)', padding: '8px 16px', display: 'flex', flexDirection: 'column' }}>
              <span className="small">1 scenario</span>
              <span className="body-b">{scenario.title}</span>
            </div>
          )}
          {nothingDue
            ? <div className="title on-dark" style={{ minHeight: 56, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>{isPauseDay() ? 'Practice is paused until the final check. See you then.' : nextDue ? `Nothing is due today. Next skill is due ${nextDue === 1 ? 'tomorrow' : `in ${nextDue} days`}.` : 'Nothing is due today.'}</div>
            : done && !extra
            ? <div className="title on-dark" style={{ height: 56, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>Done for today. Next session tomorrow.</div>
            : <Btn cream onClick={start}>Start session</Btn>}
          {canExtra && <Btn cream onClick={() => setExtra(true)}>Practice anyway</Btn>}
        </div>

        {!tourSeen() && (
          <button type="button" className="today-survey" onClick={() => nav('/tour')}
            style={{ background: 'var(--sky)', borderRadius: 24, padding: '14px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, textAlign: 'left' }}>
            <span style={{ display: 'flex', flexDirection: 'column' }}>
              <span className="body-b">How Recall works</span>
              <span className="small">How it picks your skills and what the labels mean.</span>
            </span>
            <span className="small-b" style={{ background: 'var(--paper)', borderRadius: 999, padding: '6px 14px', whiteSpace: 'nowrap' }}>3 cards</span>
          </button>
        )}

        {PILOT && !state.survey.field && (
          <button type="button" className="today-survey" onClick={() => nav('/setup/survey')}
            style={{ background: 'var(--sand)', borderRadius: 24, padding: '14px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, textAlign: 'left' }}>
            <span style={{ display: 'flex', flexDirection: 'column' }}>
              <span className="body-b">New: pick your field</span>
              <span className="small">Practice biology, physics, economics and more. Your progress is kept.</span>
            </span>
            <span className="small-b" style={{ background: 'var(--paper)', borderRadius: 999, padding: '6px 14px', whiteSpace: 'nowrap' }}>9 fields</span>
          </button>
        )}

        {surveyDue() !== null && (
          <button type="button" className="today-survey" onClick={() => nav('/checkin')}
            style={{ background: 'var(--sand)', borderRadius: 24, padding: '14px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, textAlign: 'left' }}>
            <span style={{ display: 'flex', flexDirection: 'column' }}>
              <span className="body-b">Quick check-in</span>
              <span className="small">Four quick questions about how Recall is going.</span>
            </span>
            <span className="small-b" style={{ background: 'var(--paper)', borderRadius: 999, padding: '6px 14px', whiteSpace: 'nowrap' }}>1 minute</span>
          </button>
        )}

        <div className="today-week" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
            <span className="body-b">{streakDays} day streak</span><span className="small muted">This week</span>
          </div>
          <div style={{ display: 'flex', gap: 8 }} role="list" aria-label="This week">
            {currentWeek().map(d => (
              <div key={d.date} role="listitem" className={`day${d.status === 'done' ? ' done' : d.status === 'today' ? ' today' : ''}`} aria-label={`${d.letter} ${d.date}${d.status === 'done' ? ', done' : d.status === 'today' ? ', today' : ''}`}>
                <span className="cap">{d.letter}</span><span className="body-b">{d.date}</span>
              </div>
            ))}
          </div>
        </div>

        {!PILOT && (() => {
          const all = Object.values(pilot().history).flat()
          const sure = all.filter(a => a.sure === 'sure')
          const tiles: Array<[string, string, string]> = [
            [String(pilot().doneDays.length), pilot().doneDays.length === 1 ? 'session done' : 'sessions done', 'var(--mist)'],
            [all.length ? `${all.filter(a => a.right).length}/${all.length}` : '0', 'answers right', 'var(--mint)'],
            [sure.length ? `${Math.round((sure.filter(a => a.right).length / sure.length) * 100)}%` : '–', '"I\'m sure" was right', 'var(--sand)'],
          ]
          return (
            <section className="today-stats desk-only" aria-label="Your progress">
              {tiles.map(([big, label, fill]) => (
                <div key={label} style={{ background: fill, borderRadius: 20, padding: 16, display: 'flex', flexDirection: 'column', gap: 4, flex: 1, minWidth: 0 }}>
                  <span className="h2" style={{ fontVariantNumeric: 'tabular-nums' }}>{big}</span><span className="cap">{label}</span>
                </div>
              ))}
              <button type="button" className="small-b today-stats-link" onClick={() => nav('/progress')}>See all progress</button>
            </section>
          )
        })()}

        {!PILOT && (
          <section className="today-glance desk-only" aria-label="All skills">
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
              <h2 className="body-b">All your skills</h2><span className="small muted">Memory since you last used each one</span>
            </div>
            {skills.map(s => (
              <button key={s.id} type="button" className="glance-row" onClick={() => nav(`/skills/${s.id}`)}>
                <span className="small-b" style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>{s.name}</span>
                <FadeCurve recall={s.recall} halfLife={s.halfLifeDays ?? 3} width={96} height={30} />
                <span className="cap" style={{ background: stateFill(skillState(s)), borderRadius: 999, padding: '2px 10px', whiteSpace: 'nowrap', width: 84, textAlign: 'center' }}>{fadeLabel(s)}</span>
              </button>
            ))}
            <p className="cap muted">Solid line: how the memory faded since you last used the skill. Dot: today. Dashed: where it goes without practice. The dotted line marks faded.</p>
          </section>
        )}
      </div>

      <div className="safe-bottom" style={{ padding: '16px 24px 24px 24px' }}>
        <Nav active="today" onGo={t => nav(`/${t}`)} />
      </div>
    </div>
  )
}
