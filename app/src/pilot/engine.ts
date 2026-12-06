//pilot engine: study code, the per-person skill split, practice history, the two schedules and the forgetting estimate.
//Everything lives in localStorage under its own key; every answer is also sent to the project's Google Sheet (log.ts).
import { CHECKIN_FROM_DAY, CHECKIN_PER_DAY, COMMON_REVIEW_DAY, COMPARISON, DUE_AT, SURVEY_DAYS, FIXED_DAYS, MODEL, PAUSE_FROM_DAY, PILOT, PILOT_DAYS } from './config'
import { itemsFor, type PilotQuestion } from './bank'
import { logEvent } from './log'

export type Group = 'model' | 'fixed'
export interface Practice { day: number; at: number; itemId: string; right: boolean; dontKnow: boolean; kind: 'practice' | 'checkin'; sure?: string }
export interface PilotState {
  code: string
  consentAt: number | null
  startDate: string | null
  groups: Record<string, Group>
  confidence: Record<string, number>
  finished: string | null
  history: Record<string, Practice[]>
  userOffset: number
  nudgeArm: 'plain' | 'streak'
  doneDays: number[]
  //main app only: the mean grade (0 to 4) of the courses that cover each skill, when the person shares grades
  grades: Record<string, number>
  //product testing: which check-ins this person has answered or skipped, by their day (3, 7, 14 ...)
  surveys?: number[]
}

//the pilot keeps one state per device; the main app keeps one per account
let KEY = 'recall.pilot.v1'
const DAY_MS = 86400000

function blank(): PilotState {
  return { code: '', consentAt: null, startDate: null, groups: {}, confidence: {}, finished: null, history: {}, userOffset: 0, nudgeArm: 'plain', doneDays: [], grades: {} }
}
let state: PilotState = load()
function load(): PilotState {
  try { const r = localStorage.getItem(KEY); if (r) return { ...blank(), ...JSON.parse(r) } } catch { /* fresh */ }
  return blank()
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* ignore */ } }
export function pilot(): PilotState { return state }
export function resetPilot() { state = blank(); save() }

//main app: point the engine at an account's own history; the account id also seeds the answer order
export function engineFor(accountId: string | null) {
  if (PILOT) return
  KEY = `recall.engine.${accountId ?? 'guest'}`
  state = load()
  if (!state.code && accountId) { state = { ...state, code: accountId, consentAt: Date.now(), startDate: String(dayNumber()) }; save() }
}
export function clearEngineFor(accountId: string) {
  try { localStorage.removeItem(`recall.engine.${accountId}`) } catch { /* ignore */ }
}

//local calendar day number, so "today" follows the participant's clock
export function dayNumber(d = new Date(Date.now())): number {
  return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / DAY_MS)
}
function startDay(): number {
  return state.startDate ? Number(state.startDate) : dayNumber()
}
//day 1 is the day of consent
export function pilotDay(): number { return dayNumber() - startDay() + 1 }

//small seeded generator, so the split can be rebuilt from the study code if a device is lost
function seeded(seed: string) {
  let h = 2166136261
  for (const c of seed) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) }
  return () => { h += 0x6d2b79f5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

//setup answers the estimate needs before the split exists (the plan screen shows them)
export function setProfile(confidence: Record<string, number>, finished: string | null, grades: Record<string, number> = state.grades) {
  if (JSON.stringify(confidence) === JSON.stringify(state.confidence) && finished === state.finished && JSON.stringify(grades) === JSON.stringify(state.grades)) return
  state = { ...state, confidence, finished, grades }
  save()
}

//a day with nothing due keeps the streak going
export function markRestDay() {
  const d = dayNumber()
  if (state.doneDays.includes(d)) return
  state = { ...state, doneDays: [...state.doneDays, d] }
  save()
  if (PILOT) logEvent('rest_day')
}

export function giveConsent(code: string) {
  const clean = code.trim().toUpperCase()
  state = { ...blank(), code: clean, consentAt: Date.now(), startDate: String(dayNumber()), nudgeArm: seeded(clean + 'nudge')() < 0.5 ? 'plain' : 'streak' }
  save()
  logEvent('consent', COMPARISON ? { nudge_arm: state.nudgeArm } : {})
}

//within-person split: shuffle the ticked skills with the code as seed, then alternate, so each half gets half the skills
export function assignGroups(ticked: string[], confidence: Record<string, number>, finished: string | null) {
  const rnd = seeded(state.code + 'split')
  const order = [...ticked].sort().map(id => ({ id, r: rnd() })).sort((a, b) => a.r - b.r).map(x => x.id)
  const first: Group = rnd() < 0.5 ? 'model' : 'fixed'
  const groups: Record<string, Group> = {}
  //the main app has no comparison: every skill follows the forgetting estimate
  order.forEach((id, i) => { groups[id] = !PILOT || !COMPARISON ? 'model' : i % 2 === 0 ? first : first === 'model' ? 'fixed' : 'model' })
  state = { ...state, groups, confidence, finished }
  save()
  if (PILOT && COMPARISON) logEvent('split', { groups: JSON.stringify(groups), confidence: JSON.stringify(confidence), finished: finished ?? '' })
}

// ---------- the forgetting estimate ----------

const GRADE_STEP = 0.5

function itemOffset(q?: PilotQuestion): number {
  return q ? -MODEL.difficultyStep * (q.difficulty - 2) : 0
}

//log2 half-life in days from the practice history, half-life regression form with the Duolingo slopes
function log2Half(skillId: string, upTo: number = Infinity): number {
  const h = (state.history[skillId] ?? []).filter(p => p.at < upTo)
  if (!h.length) {
    const c = state.confidence[skillId] ?? 3
    //a grade shared for the courses behind this skill moves the start a little: B (3.0) is neutral
    const g = state.grades?.[skillId]
    return MODEL.startLog2Half + MODEL.confidenceStep * (c - 3) + (g === undefined ? 0 : GRADE_STEP * (g - 3)) + state.userOffset
  }
  const right = h.filter(p => p.right).length
  const wrong = h.length - right
  return MODEL.mu + state.userOffset + MODEL.bRight * Math.sqrt(1 + right) + MODEL.bWrong * Math.sqrt(1 + wrong)
}
export function halfLifeDays(skillId: string): number {
  return Math.pow(2, log2Half(skillId))
}

//days since the last practice, or since the end of the program before any practice
function gapDays(skillId: string, now = Date.now()): number {
  const h = state.history[skillId] ?? []
  if (h.length) return Math.max(0, (now - h[h.length - 1].at) / DAY_MS)
  if (state.finished) {
    const t = Date.parse(state.finished)
    if (!Number.isNaN(t)) return Math.min(365, Math.max(30, (now - t) / DAY_MS))
  }
  return 180
}

//a right answer lifts recall to the ceiling; a miss or "I don't know" leaves it under the fade line, so the skill comes back the next day
export const MISS_START = 0.5
function startLevel(skillId: string): number {
  const h = state.history[skillId] ?? []
  return !h.length || h[h.length - 1].right ? MODEL.ceiling : MISS_START
}
export function recallNow(skillId: string, now = Date.now()): number {
  return startLevel(skillId) * Math.pow(2, -gapDays(skillId, now) / halfLifeDays(skillId))
}

//plain facts for "why this skill" lines
export function practiced(skillId: string): boolean { return (state.history[skillId] ?? []).length > 0 }
export function lastAnswer(skillId: string): { right: boolean; daysAgo: number } | null {
  const h = state.history[skillId] ?? []
  if (!h.length) return null
  const p = h[h.length - 1]
  return { right: p.right, daysAgo: dayNumber() - p.day }
}
//share of the last four answers that were wrong (0 to 1); null before any practice
export function missRate(skillId: string): number | null {
  const h = (state.history[skillId] ?? []).slice(-4)
  return h.length ? h.filter(p => !p.right).length / h.length : null
}
//whole days until the skill is due again: 0 means today, null before any practice
export function nextDueInDays(skillId: string): number | null {
  const h = state.history[skillId] ?? []
  if (!h.length) return null
  const start = startLevel(skillId)
  const t = start <= DUE_AT ? 0 : halfLifeDays(skillId) * Math.log2(start / DUE_AT) - gapDays(skillId)
  const days = Math.max(0, Math.ceil(t))
  return lastPracticeDay(skillId) === dayNumber() ? Math.max(1, days) : days
}

//plain state input for the UI: 0 means already at or under the fade line, 1 to 3 means close to it, else far
export function daysUntilFade(skillId: string): number {
  const r = recallNow(skillId)
  if (r <= DUE_AT) return 0
  const h = halfLifeDays(skillId)
  return Math.max(0, Math.floor(h * Math.log2(startLevel(skillId) / DUE_AT) - gapDays(skillId)))
}

// ---------- the two schedules ----------

function firstPracticeDay(skillId: string): number | null {
  const h = state.history[skillId] ?? []
  return h.length ? h[0].day : null
}
function lastPracticeDay(skillId: string): number | null {
  const h = state.history[skillId] ?? []
  return h.length ? h[h.length - 1].day : null
}

export function isDue(skillId: string, today = dayNumber()): { due: boolean; overdue: number } {
  const first = firstPracticeDay(skillId)
  if (first === null || lastPracticeDay(skillId) === today) return { due: false, overdue: 0 }
  //testers who started on the comparison build keep their old groups in storage; without COMPARISON every skill follows the estimate
  if (COMPARISON && state.groups[skillId] === 'fixed') {
    //the closing check-in counts as a review too
    const reviews = (state.history[skillId] ?? []).length - 1
    const next = FIXED_DAYS[reviews]
    if (next === undefined) return { due: false, overdue: 0 }
    return { due: today >= first + next, overdue: today - (first + next) }
  }
  const r = recallNow(skillId)
  return { due: r <= DUE_AT, overdue: DUE_AT - r }
}

export interface Plan { skillIds: string[]; checkin: boolean }

//today's session: closing check-in after the pilot, else due skills first (most overdue, then priority), then new skills
//size: how many skills fit the time the person chose; extra: "Practice anyway", the weakest skills not yet practiced today
export function todaysPlan(ticked: string[], priority: (id: string) => number, size = 3, extra = false): Plan {
  const today = dayNumber()
  const doneToday = ticked.filter(id => lastPracticeDay(id) === today)
  if (PILOT && COMPARISON && pilotDay() >= CHECKIN_FROM_DAY) {
    const open = ticked.filter(id => (state.history[id] ?? []).length && !(state.history[id] ?? []).some(p => p.kind === 'checkin'))
    const todayChecked = ticked.filter(id => (state.history[id] ?? []).some(p => p.kind === 'checkin' && p.day === today))
    if (open.length || todayChecked.length) return { skillIds: [...todayChecked, ...open].slice(0, CHECKIN_PER_DAY), checkin: true }
  }
  //common last review: every practiced skill once, whatever its half or schedule
  if (PILOT && COMPARISON && pilotDay() === COMMON_REVIEW_DAY) {
    return { skillIds: ticked.filter(id => (state.history[id] ?? []).length), checkin: false }
  }
  //pause before the check: no practice in either half
  if (isPauseDay()) return { skillIds: [], checkin: false }
  const due = ticked.filter(id => isDue(id, today).due)
    .sort((a, b) => isDue(b, today).overdue - isDue(a, today).overdue || priority(b) - priority(a))
  const fresh = ticked.filter(id => !(state.history[id] ?? []).length).sort((a, b) => priority(b) - priority(a))
  //weakest first: most misses lately, then lowest recall
  const weakest = ticked.filter(id => (state.history[id] ?? []).length && lastPracticeDay(id) !== today)
    .sort((a, b) => (missRate(b) ?? 0) - (missRate(a) ?? 0) || recallNow(a) - recallNow(b))
  if (extra) return { skillIds: [...fresh, ...weakest].slice(0, size), checkin: false }
  const core = [...doneToday, ...due, ...fresh].filter((v, i, a) => a.indexOf(v) === i)
  //light days are topped up with the weakest skills, so a session is never empty while there is something to practice
  const topped = doneToday.length ? core : [...core, ...weakest].filter((v, i, a) => a.indexOf(v) === i)
  return { skillIds: topped.slice(0, size), checkin: false }
}

//the item for this skill today: new items first; a check-in uses the one seen longest ago
export function itemFor(skillId: string, checkin: boolean): PilotQuestion | undefined {
  const q = pickItem(skillId, checkin)
  return q && shuffled(q)
}

//answer options in a per-person order seeded by code and item, so the right answer is not always in the same spot;
//option ids keep their bank letters, so answers and logs still use the bank's key
function shuffled(q: PilotQuestion): PilotQuestion {
  const rnd = seeded(state.code + q.id)
  const options = q.options.map(o => ({ o, r: rnd() })).sort((a, b) => a.r - b.r).map(x => x.o)
  return { ...q, options }
}

function pickItem(skillId: string, checkin: boolean): PilotQuestion | undefined {
  const items = itemsFor(skillId)
  if (!items.length) return undefined
  const h = state.history[skillId] ?? []
  const todays = h.find(p => p.day === dayNumber() && p.kind === (checkin ? 'checkin' : 'practice'))
  if (todays) return items.find(q => q.id === todays.itemId)
  const lastSeen = (id: string) => Math.max(-1, ...h.filter(p => p.itemId === id).map(p => p.at))
  if (checkin) return [...items].sort((a, b) => lastSeen(a.id) - lastSeen(b.id))[0]
  //practice: the first item (easiest first) not seen yet; once all are seen, the one seen longest ago
  return items.find(q => lastSeen(q.id) < 0) ?? [...items].sort((a, b) => lastSeen(a.id) - lastSeen(b.id))[0]
}

//record one answer, update the person's offset, and send the row
export function recordAnswer(q: PilotQuestion, picked: string, sure: string, right: boolean, checkin: boolean) {
  const skillId = q.skillId
  const now = Date.now()
  const before = recallNow(skillId, now)
  const gap = gapDays(skillId, now)
  const hist = state.history[skillId] ?? []
  const half = halfLifeDays(skillId)
  //online step on the log likelihood of this answer, only for real reviews (not the first practice from course memory)
  let offset = state.userOffset
  if (hist.length) {
    const p = Math.min(0.999, Math.max(0.001, before))
    const g = (gap * Math.LN2 * Math.LN2) / half
    offset = Math.max(-MODEL.offsetLimit, Math.min(MODEL.offsetLimit, offset + MODEL.learnRate * ((right ? 1 : 0) - p) / (1 - p) * g))
  }
  const entry: Practice = { day: dayNumber(), at: now, itemId: q.id, right, dontKnow: sure === 'dontKnow', kind: checkin ? 'checkin' : 'practice', sure }
  const isRepeatToday = hist.some(p => p.day === entry.day && p.itemId === q.id && p.kind === entry.kind)
  if (isRepeatToday) return { before, after: recallTomorrow(skillId) }
  state = { ...state, userOffset: offset, history: { ...state.history, [skillId]: [...hist, entry] } }
  save()
  if (PILOT) logEvent('answer', {
    skill: skillId, ...(COMPARISON ? { group: state.groups[skillId] ?? '' } : {}), item: q.id, format: q.format, kind: entry.kind, shown_order: q.options.map(o => o.id).join(''),
    picked, sure, right: right ? 1 : 0, dont_know: entry.dontKnow ? 1 : 0, gap_days: gap.toFixed(3),
    predicted: before.toFixed(4), half_life_days: half.toFixed(2), n_before: hist.length, user_offset: offset.toFixed(3),
  })
  return { before, after: recallTomorrow(skillId) }
}

export function recallTomorrow(skillId: string): number {
  return recallNow(skillId, Date.now() + DAY_MS)
}

export function markDayDone() {
  const d = dayNumber()
  if (!state.doneDays.includes(d)) { state = { ...state, doneDays: [...state.doneDays, d] }; save() }
}

export function streak(): number {
  let n = 0
  for (let d = dayNumber(); state.doneDays.includes(d); d--) n++
  if (n === 0) for (let d = dayNumber() - 1; state.doneDays.includes(d); d--) n++
  return n
}

export function isPauseDay(): boolean {
  if (!PILOT || !COMPARISON) return false
  const d = pilotDay()
  return d >= PAUSE_FROM_DAY && d < CHECKIN_FROM_DAY
}

export function isPilotOver(): boolean {
  if (!COMPARISON) return false
  return pilotDay() > PILOT_DAYS && todaysPlanEmpty()
}
function todaysPlanEmpty(): boolean {
  return Object.keys(state.groups).every(id => (state.history[id] ?? []).some(p => p.kind === 'checkin') || !(state.history[id] ?? []).length)
}

//curve segments for the skill page, from the real practice days
export function curveFor(skillId: string) {
  const h = state.history[skillId] ?? []
  const today = dayNumber()
  const origin = h.length ? h[0].day : today
  const days = Math.max(42, today - origin + 7)
  const segs: { fromDay: number; toDay: number; start: number; halfLife: number }[] = []
  h.forEach((p, i) => {
    const from = p.day - origin
    const to = i + 1 < h.length ? h[i + 1].day - origin : days
    if (i + 1 < h.length && h[i + 1].day === p.day) return
    segs.push({ fromDay: from, toDay: to, start: p.right ? MODEL.ceiling : MISS_START, halfLife: Math.pow(2, log2Half(skillId, p.at + 1)) })
  })
  if (!segs.length) segs.push({ fromDay: 0, toDay: days, start: recallNow(skillId), halfLife: halfLifeDays(skillId) })
  return { axisDays: days, todayDay: today - origin, segments: segs, practiceDays: [...new Set(h.map(p => p.day - origin))], projectionFromDay: today - origin }
}

//main app demo account only: six earlier days of practice, so a visitor sees a lived-in account without setting anything up
export function seedDemoHistory(skillIds: string[]) {
  if (PILOT || Object.keys(state.history).length || !skillIds.length) return
  const today = dayNumber()
  const history: Record<string, Practice[]> = {}
  const doneDays: number[] = []
  let n = 0
  for (let ago = 6; ago >= 1; ago--) {
    const day = today - ago
    doneDays.push(day)
    for (let k = 0; k < 3; k++) {
      const skillId = skillIds[(ago * 3 + k) % skillIds.length]
      const items = itemsFor(skillId)
      if (!items.length) continue
      const q = items[n % items.length]
      const right = n % 4 !== 3
      const sure = n % 3 === 0 ? 'notSure' : 'sure'
      const at = Date.now() - ago * DAY_MS - (3 - k) * 60000
      ;(history[skillId] ??= []).push({ day, at, itemId: q.id, right, dontKnow: false, kind: 'practice', sure })
      n++
    }
  }
  for (const id of Object.keys(history)) history[id].sort((a, b) => a.at - b.at)
  state = { ...state, history, doneDays }
  save()
}

//product testing: a check-in is due on day 3, 7, 14 and so on, until answered or skipped; returns that check-in's day
export function surveyDue(): number | null {
  if (!state.consentAt) return null
  const day = [...SURVEY_DAYS].reverse().find(d => pilotDay() >= d)
  if (day === undefined || (state.surveys ?? []).includes(day)) return null
  return day
}
export function markSurvey(day: number) {
  state = { ...state, surveys: [...(state.surveys ?? []), day] }
  save()
}
