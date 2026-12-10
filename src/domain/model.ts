export const MAX_REQUEST_LENGTH = 20_000
export const MAX_REPLY_LENGTH = 2_000
export const PENDING = 'To be confirmed'

export type Status = 'confirmed' | 'unclear' | 'missing'
export type Category = 'auto' | 'website' | 'landing' | 'portfolio' | 'business' | 'other'
export type Phase = 'launch' | 'later' | 'phase-two' | 'phase-three'
export type Kind =
  | 'objective' | 'deliverable' | 'constraint' | 'client' | 'developer'
  | 'timing' | 'budget' | 'choice' | 'exclusion' | 'conditional' | 'conflict'
  | 'coverage' | 'acceptance'

export interface Source {
  id: string
  type: 'request' | 'reply'
  text: string
}

export interface Citation {
  sourceId: string
  start: number
  end: number
}

export interface Decision {
  id: string
  topic: string
  label: string
  value: string
  status: Status
  kind: Kind
  phase: Phase
  citations: Citation[]
  explanation: string
  condition?: string
  authorProvided?: boolean
}

export interface ProjectInput {
  name: string
  category: Category
  text: string
}

export interface Analysis {
  input: ProjectInput
  source: Source
  category: Category
  decisions: Decision[]
}

export type Impact = 'Scope and effort' | 'Schedule' | 'Ownership' | 'Preference'

export interface Question {
  id: string
  decisionId: string
  text: string
  reason: string
  impact: Impact
}

export const statusLabels: Record<Status, string> = {
  confirmed: 'Confirmed',
  unclear: 'Unclear',
  missing: 'Missing',
}

export const categoryLabels: Record<Category, string> = {
  auto: 'Detect from request',
  website: 'Website',
  landing: 'Landing page',
  portfolio: 'Portfolio',
  business: 'Small business site',
  other: 'Other project',
}

export const phaseLabels: Record<Phase, string> = {
  launch: 'Launch',
  later: 'Later phase',
  'phase-two': 'Phase two',
  'phase-three': 'Phase three',
}

export const kindLabels: Record<Kind, string> = {
  objective: 'Objective',
  deliverable: 'Deliverable',
  constraint: 'Constraint',
  client: 'Client responsibility',
  developer: 'Developer responsibility',
  timing: 'Timeline',
  budget: 'Budget',
  choice: 'Open decision',
  exclusion: 'Exclusion',
  conditional: 'Conditional',
  conflict: 'Conflict',
  coverage: 'Needs review',
  acceptance: 'Definition of done',
}

export function canEnterLaunch(decision: Decision) {
  return decision.status === 'confirmed'
    && decision.kind === 'deliverable'
    && decision.phase === 'launch'
}

export function citationText(citation: Citation, sources: readonly Source[]) {
  const source = sources.find(({ id }) => id === citation.sourceId)
  if (!source || !Number.isInteger(citation.start) || !Number.isInteger(citation.end)
    || citation.start < 0 || citation.end <= citation.start || citation.end > source.text.length) {
    return undefined
  }
  return source.text.slice(citation.start, citation.end)
}

export function decisionId(topic: string, phase: Phase = 'launch') {
  return phase + ':' + topic
}

export function usesBookingLink(value?: string) {
  return value === 'Existing booking link' || value === 'Booking link'
}

export function concise(text: string) {
  return text.trim().replace(/\s+/gu, ' ').replace(/[.!?;,]+$/u, '')
}
