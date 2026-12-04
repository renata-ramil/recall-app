//fields Recall covers, as shown on the field picker. Data science is ranked by real job postings;
//the other fields have full question banks and are ranked by how faded each skill is.
import { MODULES } from './modules'

export interface Field { id: string; name: string; blurb: string; roles: string[]; skills: string[]; jobData: boolean }

export const FIELDS: Field[] = [
  {
    id: 'data-science', name: 'Data science', jobData: true,
    blurb: '10 skills, 100 questions and 3 work scenarios, ranked by real job postings.',
    roles: ['Data analyst', 'Data scientist', 'Business analyst', 'ML engineer'],
    skills: ['Data cleaning', 'Exploring and plotting data', 'Probability', 'Statistical inference', 'Regression', 'Causal thinking', 'Machine learning basics', 'Bayesian modeling', 'Python and SQL', 'Communicating results'],
  },
  ...MODULES.map(m => ({
    id: m.id, name: m.name, jobData: false, roles: m.roles, skills: m.topics.map(t => t.name),
    blurb: `${m.topics.length} skills and ${m.items.length} questions.`,
  })),
]

export const fieldById = (id: string | null | undefined) => FIELDS.find(f => f.id === id)
