import { decisionPriority } from './catalog'
import { phaseLabels } from './model'
import type { Decision, Impact, Question } from './model'

const blockers: Record<string, [string, string, Impact]> = {
  'reservation-method': ['How should visitors reserve: an existing booking link, direct contact, or a form on the site?', 'A link and a custom booking flow require different implementation and estimates.', 'Scope and effort'],
  'reservation-url': ['What is the exact URL for the booking link?', 'The address is needed to connect and test the reservation action.', 'Scope and effort'],
  'launch-date': ['What date or delivery window should we plan the launch around?', 'The launch target determines scheduling and review time.', 'Schedule'],
  'scope': ['Which pages or deliverables are required at launch?', 'The launch deliverables determine what the team can quote.', 'Scope and effort'],
  'acceptance': ['What will you check before signing off on the finished project?', 'Agreed acceptance criteria give the team a clear handover point.', 'Ownership'],
  'budget': ['What budget range or spending limit should the estimate respect?', 'The available budget affects which implementation is feasible.', 'Scope and effort'],
}

export function questionFor(d: Decision): Question {
  let item = blockers[d.topic]
  if (d.kind === 'conflict') item = ['Which instruction should we follow for ' + d.label.toLowerCase() + ' at ' + phaseLabels[d.phase].toLowerCase() + '?', 'The instructions disagree. Choosing one changes what goes into the estimate.', 'Scope and effort']
  else if (d.kind === 'conditional') item = ['Is ' + d.label.toLowerCase() + ' approved, and for which phase?', 'The team needs a commitment before including conditional work in the estimate.', 'Scope and effort']
  else if (d.topic.startsWith('ownership-')) {
    const content = d.topic.slice(10).replace('copy', 'page copy').replace('schedule', 'final schedule text').replace('menu', 'final menu')
    item = ['Who will provide the ' + content + '?', 'Assigning an owner prevents a content delay at handoff.', 'Ownership']
  } else if (d.topic.startsWith('vague-')) item = ['What would “' + d.value + '” look like to you in the finished work?', 'A concrete example gives the reviewer a shared design criterion.', 'Preference']
  else if (d.kind === 'coverage') item = ['What deliverable or decision should we take from “' + d.value + '”?', 'This wording needs a human interpretation before it can affect the estimate.', 'Scope and effort']
  item ??= ['What should we agree on for ' + d.label.toLowerCase() + '?', 'Resolving this decision clarifies the work to include.', 'Scope and effort']
  const text = d.kind === 'conditional' && d.condition ? item[0] + ' The request says “' + d.condition + '”.' : item[0]
  return { id: 'q-' + d.id, decisionId: d.id, text, reason: item[1], impact: item[2] }
}

export function questions(decisions: Decision[]): Question[] {
  const rank = (d: Decision) => d.phase !== 'launch' ? 60 : d.kind === 'conflict' ? 0 : d.kind === 'coverage' ? 23 : decisionPriority(d.topic, d.phase)
  const seen = new Set<string>()
  return decisions.filter(d => d.status !== 'confirmed').sort((a, b) => rank(a) - rank(b))
    .map(questionFor).filter(q => {
      if (seen.has(q.text)) return false
      seen.add(q.text)
      return true
    }).slice(0, 3)
}
