//glue between the app screens and the pilot engine: today's skills, questions and scenario
import { api, priority } from '../api'
import type { AppState } from '../state/store'
import type { Question, Scenario } from '../api/types'
import { PILOT } from './config'
import { SCENARIOS, activeScenarios } from './bank'
import { COMMON_REVIEW_DAY, COMPARISON } from './config'
import { dayNumber, itemFor, pilotDay, todaysPlan } from './engine'

export interface SessionPlan { skillIds: string[]; questions: Question[]; scenario: Scenario | undefined; checkin: boolean }

//how many skills fit the time the person chose in setup
export function planSize(timePerDay: string | null | undefined): number {
  const m = Number(String(timePerDay ?? '').match(/\d+/)?.[0] ?? 5)
  return m >= 15 ? 6 : m >= 10 ? 5 : 3
}

//rough length of a session: about 40 seconds a question, 3 minutes a scenario
export function estimateMinutes(plan: SessionPlan): number {
  return Math.max(1, Math.round(plan.questions.length * 0.7 + (plan.scenario ? 3 : 0)))
}

export function sessionPlan(state: AppState, extra = false): SessionPlan {
  const roles = state.survey.targetRoles
  const tickedIds = Object.entries(state.topics).filter(([, t]) => t.ticked).map(([id]) => id)
  const pr = (id: string) => { const s = api.skill(id, roles); return s ? priority(s) : 0 }
  const plan = todaysPlan(tickedIds, pr, planSize(state.survey.timePerDay), extra)
  const questions = plan.skillIds.map(id => itemFor(id, plan.checkin)).filter((q): q is NonNullable<typeof q> => Boolean(q))
  //a scenario every third day, rotating through the three in the content bank, so none repeats within nine days;
  //none on check-in days, the common review day or in "Practice anyway"; the main app counts calendar days
  const day = PILOT ? pilotDay() : dayNumber()
  const scs = activeScenarios()
  const scenario = scs.length && !plan.checkin && !extra && !(PILOT && COMPARISON && day === COMMON_REVIEW_DAY) && day % 3 === 1 ? scs[Math.floor((day - 1) / 3) % scs.length] : undefined
  return { skillIds: plan.skillIds, questions, scenario, checkin: plan.checkin }
}

//the plan is frozen when a session starts, so answering never reorders the questions mid-session
export function frozenPlan(state: AppState): SessionPlan {
  const s = state.session
  if (!s.planIds) return sessionPlan(state)
  const questions = s.planIds.map(id => itemFor(id, Boolean(s.planCheckin))).filter((q): q is NonNullable<typeof q> => Boolean(q))
  const scenario = s.planScenarioId ? SCENARIOS.find(x => x.id === s.planScenarioId) : undefined
  return { skillIds: s.planIds, questions, scenario, checkin: Boolean(s.planCheckin) }
}
