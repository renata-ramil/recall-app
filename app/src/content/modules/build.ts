//a compact way to write a field's question bank: skills, each with its questions
//a question is [level, stem, [A, B, C, D], key, why]; option letters are added here

export type Row = [number, string, [string, string, string, string], 'A' | 'B' | 'C' | 'D', string]
export type SkillRows = [string, string, string, Row[]]

export interface ModuleItem {
  id: string; skillId: string; level: number; stem: string
  options: Record<string, string>; key: string; explanation: string
}
export interface ModuleTopic { id: string; name: string; plain: string }
export interface FieldModule {
  id: string; name: string; prefix: string; roles: string[]
  topics: ModuleTopic[]; items: ModuleItem[]
}

export function mod(id: string, name: string, prefix: string, roles: string[], skills: SkillRows[]): FieldModule {
  const topics: ModuleTopic[] = []
  const items: ModuleItem[] = []
  for (const [key, skillName, plain, rows] of skills) {
    const skillId = `${prefix}-${key}`
    topics.push({ id: skillId, name: skillName, plain })
    rows.forEach(([level, stem, opts, k, why], i) => {
      items.push({
        id: `${skillId}-${String(i + 1).padStart(2, '0')}`, skillId, level, stem,
        options: { A: opts[0], B: opts[1], C: opts[2], D: opts[3] }, key: k, explanation: why,
      })
    })
  }
  return { id, name, prefix, roles, topics, items }
}
