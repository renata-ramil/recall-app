//every field Recall covers besides data science, and which field the signed-in person studies
//data science keeps its own bank (pilot/bank.json) with job weights from real postings
import type { FieldModule } from './build'
import biology from './biology'
import chemistry from './chemistry'
import physics from './physics'
import economics from './economics'
import psychology from './psychology'
import software from './software'
import business from './business'
import ux from './ux'

export type { FieldModule, ModuleItem, ModuleTopic } from './build'
export const DATA_SCIENCE = 'data-science'
export const MODULES: FieldModule[] = [biology, chemistry, physics, economics, psychology, software, business, ux]
export const moduleById = (id: string | null | undefined) => MODULES.find(m => m.id === id)

let active = DATA_SCIENCE
//set from the account's field before screens read skills; anything unknown falls back to data science
export function setActiveField(id: string | null | undefined) { active = moduleById(id) ? (id as string) : DATA_SCIENCE }
export const activeField = () => active
export const activeModule = (): FieldModule | undefined => moduleById(active)
