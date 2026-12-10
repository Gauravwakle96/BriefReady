import { canEnterLaunch, citationText, kindLabels, PENDING, phaseLabels } from './model'
import type { Decision } from './model'
import { checkedValue, visibleDecisions } from './review'
import type { Review } from './review'
import { questions } from './questions'

export const sections = ['Overview', 'Objectives', 'Deliverables', 'Features', 'Technical constraints', 'Timeline', 'Budget',
  'Client responsibilities', 'Developer responsibilities', 'Exclusions', 'Future phases', 'Confirmed decisions', 'Open decisions', 'Definition of done'] as const
export type Section = typeof sections[number]

export function sectionFor(d: Decision): Section {
  if (d.status !== 'confirmed') return 'Open decisions'
  if (d.phase !== 'launch') return 'Future phases'
  if (d.kind === 'deliverable') return d.topic === 'scope' || d.topic.startsWith('page-') || d.authorProvided && !d.citations.length ? 'Deliverables' : 'Features'
  const types: Partial<Record<Decision['kind'], Section>> = {
    objective: 'Objectives', constraint: 'Technical constraints', timing: 'Timeline', budget: 'Budget',
    client: 'Client responsibilities', developer: 'Developer responsibilities', exclusion: 'Exclusions', acceptance: 'Definition of done', choice: 'Confirmed decisions',
  }
  return types[d.kind] ?? 'Open decisions'
}

export function lineText(state: Review, d: Decision) {
  if (d.status !== 'confirmed') return d.label + ' — ' + PENDING + (state.wording[d.id] ? ' (' + state.wording[d.id] + ')' : '')
  const phase = d.phase === 'launch' ? '' : phaseLabels[d.phase] + ' · '
  return phase + checkedValue(state, d)
}

export function sectionDecisions(state: Review, section: Section) {
  const decisions = visibleDecisions(state)
  if (section === 'Overview') return decisions.filter(d => d.topic === 'scope' && canEnterLaunch(d))
  return decisions.filter(d => sectionFor(d) === section)
}
export function checklist(state: Review) {
  return visibleDecisions(state).filter(d => canEnterLaunch(d) && !state.removed[d.id])
}
export function origin(state: Review, d: Decision) {
  if (state.wording[d.id] !== undefined || d.authorProvided) return 'Reviewer wording'
  if (d.citations.some(c => c.sourceId !== 'request')) return 'Client reply'
  return d.citations.length ? 'Original request' : 'Open decision'
}

export function exportBrief(state: Review) {
  const references = new Map<string, number>()
  const evidence: string[] = []
  const blocks = sections.map(section => {
    const lines = sectionDecisions(state, section).map(d => {
      const value = lineText(state, d)
      const tag = origin(state, d)
      const refs = d.citations.flatMap(c => {
        const quote = citationText(c, state.sources)
        if (!quote) return []
        const key = c.sourceId + ':' + c.start + ':' + c.end
        let number = references.get(key)
        if (number === undefined) {
          number = references.size + 1
          references.set(key, number)
          const source = c.sourceId === 'request' ? 'Original request' : 'Client reply'
          evidence.push('[' + number + '] ' + source + ' — “' + quote + '”')
        }
        return '[' + number + ']'
      })
      const attribution = tag === 'Reviewer wording' ? ' [reviewer wording]' : ''
      return '- ' + value + attribution + (refs.length ? ' ' + refs.join(' ') : '')
    })
    if (state.notes[section]) lines.push('- ' + state.notes[section] + ' [reviewer note]')
    return section + '\n' + (lines.join('\n') || PENDING)
  })
  if (evidence.length) blocks.push('Source evidence\n' + evidence.join('\n'))
  return (state.analysis.input.name.trim() || 'Untitled project') + ' · Project brief\n\n' + blocks.join('\n\n')
}
export function exportChecklist(state: Review) {
  return checklist(state).map(d => (state.done[d.id] ? '[x] ' : '[ ] ') + checkedValue(state, d)
    + (origin(state, d) === 'Reviewer wording' ? ' [reviewer wording]' : '')).join('\n') || 'No confirmed launch deliverables.'
}
export function exportQuestions(state: Review) {
  return reviewedQuestions(state).map((q, i) => (i + 1) + '. ' + q.text).join('\n') || 'No open client questions.'
}
export function reviewedQuestions(state: Review) {
  return questions(visibleDecisions(state)).map(q => {
    const edit = state.questionWording[q.id]
    const edited = edit?.original === q.text
    return { ...q, original: q.text, text: edited ? edit.text : q.text, edited }
  })
}

export function related(state: Review, d: Decision) {
  return visibleDecisions(state).filter(other => other.id !== d.id && (other.topic === d.topic
    || d.citations.some(c => other.citations.some(o => o.sourceId === c.sourceId && o.start === c.start && o.end === c.end))
    || (d.topic.startsWith('reservation') && other.topic.startsWith('reservation'))))
}

export function typeLabel(d: Decision) {
  return d.phase !== 'launch' ? phaseLabels[d.phase] + ' · ' + kindLabels[d.kind] : kindLabels[d.kind]
}
