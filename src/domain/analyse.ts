import { concise, decisionId, MAX_REQUEST_LENGTH, usesBookingLink } from './model'
import type { Analysis, Category, Citation, Decision, Kind, Phase, ProjectInput, Source, Status } from './model'
import { pageCount, pageList, pageListNames, pageLiteral, requestVerb, vagueWords, websiteNoun, workPatterns } from './catalog'
import { budgetPattern, citation, clauses, conditionalText, extractUrls, phaseOf, preciseDatePattern, vagueTimingPattern } from './text'
import type { Clause } from './text'

type Mark = Pick<Decision, 'topic' | 'label' | 'value' | 'kind' | 'status'> & {
  explanation?: string
  condition?: string
}

const website = /\b(?:landing page|one[- ]page (?:site|website)|website|web site|microsite|portfolio|online store|site)\b/iu
const launchTiming = /\b(?:go live|launch|deadline|due|ship|ready|deliver(?:ed|y)?|complete(?:d)?|finish(?:ed)?)\b/iu
const contentTypes = /\b(photos?|images?|(?:page |site |website |final )?copy|text|written content|brand assets?|logos?|content|schedule(?: text)?|menu(?: text)?|product data)\b/giu
const actor = /\b(?:we|i|our team|the client|client|the developer|developer|you|your team)\s+(?:(?:will|can|shall|must|should|are going to)\s+|[’']ll\s+)?(?:supply|send|provide|write|share|prepare|create|produce|deliver|upload|handle|take care of|own)\b|\b(?:we|i|you)[’']ll\s+(?:supply|send|provide|write|share|prepare|create|produce|deliver|upload|handle|take care of|own)\b/iu
const noWork = /\b(?:no|never|without|exclude|skip|omit|out of scope|cannot|can[’']t|not (?:need(?:ed)?|required|included|part of)|(?:do|does|did|will|should|must|would|can)\s+not|don[’']t|doesn[’']t|won[’']t|isn[’']t|aren[’']t)\b/iu
const assertion = /\b(?:already (?:has|have|includes?|supports?)|currently (?:has|have|supports?|includes?)|for inspiration|similar to|for reference|(?:for )?example|instead of|rather than)\b/iu
const quotedExample = /\b(?:reference|inspiration|example)\b/iu

function groupCategory(input: ProjectInput): Category {
  if (input.category !== 'auto') return input.category
  if (/\bportfolio\b/iu.test(input.text)) return 'portfolio'
  if (/\b(?:landing page|one[- ]page website|one[- ]page site)\b/iu.test(input.text)) return 'landing'
  if (/\b(?:small business|business site|company website)\b/iu.test(input.text)) return 'business'
  return websiteNoun.test(input.text) ? 'website' : 'other'
}

function ownership(text: string) {
  const match = actor.exec(text)
  if (!match || noWork.test(text.slice(0, match.index + match[0].length))) return null
  const owner = /^(?:you\b|your team\b|(?:the )?developer\b)/iu.test(match[0]) ? 'developer' : 'client'
  const tail = text.slice(match.index + match[0].length)
  const matches = [...tail.matchAll(contentTypes)].map(value => {
    const noun = value[0]
    if (/^(?:photos?|images?)$/iu.test(noun)) return 'photos'
    if (/copy|content|^text$/iu.test(noun)) return 'copy'
    if (/schedule/iu.test(noun)) return 'schedule'
    if (/menu/iu.test(noun)) return 'menu'
    return noun.toLowerCase()
  })
  const tentative = /\b(?:can|should)\b/iu.test(match[0])
  return matches.length ? { owner, types: [...new Set(matches)], tentative } as const : null
}

function scopeAt(text: string, start: number, end: number, inherited: Phase) {
  const before = text.slice(0, start)
  const timingStart = before.lastIndexOf(':')
  const openPhase = timingStart >= 0 ? phaseOf(before.slice(0, timingStart)) : undefined
  const local = text.slice(timingStart >= 0 ? timingStart + 1 : 0)
  const relative = start - (timingStart + 1)
  const boundaries = [...local.matchAll(/,|\b(?:but|however|whereas|instead|and then|while)\b/giu)]
  const left = boundaries.filter(boundary => boundary.index < relative).pop()
  const right = boundaries.find(m => m.index >= relative + end - start)
  const segment = local.slice(left ? left.index + left[0].length : 0, right?.index)
  const offset = relative - (left ? left.index + left[0].length : 0)
  const segmentPrefix = segment.slice(0, Math.max(0, offset))
  const prefix = left && left[0] === ',' && !requestVerb.test(segmentPrefix)
    ? local.slice(0, relative) : segmentPrefix
  const suffix = segment.slice(Math.max(0, offset + end - start))
  const negated = !/\bnot only\b/iu.test(prefix)
    && (noWork.test(prefix) || /^\s+(?:is|are|should be|must be|will be)\s+(?:out of scope|not (?:needed|required|included)|excluded)\b/iu.test(suffix))
  const governingCondition = /^(?:if|only if|unless|provided|subject to|once)\b/iu.test(local.trim()) ? conditionalText(local) : undefined
  return { phase: phaseOf(segment) ?? openPhase ?? inherited, negated, condition: conditionalText(segment) ?? governingCondition, segment }
}

function unsureAboutUse(text: string) {
  return /^(?:(?:would|could|can|should|do|does|is|are|what|which|how|whether)\b)/iu.test(text.trim())
    || /\b(?:haven[’']t decided|not sure|undecided|decide whether|do we need|need to decide|whether to)\b/iu.test(text)
}

function knownMeaning(text: string) {
  return requestVerb.test(text)
    || noWork.test(text)
    || /\b(?:required|required features|requirements|out of scope|must[- ]have)\b/iu.test(text)
    || !/\b(?:a|an|the|this|it|your|is|are|was|we|they)\b/iu.test(text) && concise(text).split(/\s+/u).length <= 6
}

function sortedDecisions(decisions: Decision[]) {
  return decisions.sort((a, b) => (a.citations[0]?.start ?? Infinity) - (b.citations[0]?.start ?? Infinity))
}

export function analyse(input: ProjectInput): Analysis {
  if (!input.text.trim()) throw new Error('Paste a client request to begin.')
  if (input.text.length > MAX_REQUEST_LENGTH) throw new Error('Shorten the request to 20,000 characters or less.')
  const source: Source = { id: 'request', type: 'request', text: input.text }
  const decisions = new Map<string, Decision>()
  const category = groupCategory(input)
  let inherited: Phase = 'launch'
  let headingEvidence: Citation | undefined
  let hasSite = false
  let hasWordedObjective = false

  function record(mark: Mark, clause?: Clause, phase: Phase = inherited) {
    const baseId = decisionId(mark.topic, phase)
    const id = mark.kind === 'conditional' && mark.condition
      ? baseId + ':if:' + concise(mark.condition).toLowerCase() : baseId
    const evidence = clause ? citation(source, clause) : null
    const explanation = mark.explanation ?? (mark.status === 'confirmed'
      ? 'The client states this directly in the request.'
      : 'The wording leaves a decision open.')
    const spans = evidence ? [evidence] : []
    if (evidence && headingEvidence && phase === inherited && clause && !phaseOf(clause.text)) spans.push(headingEvidence)
    const next: Decision = { ...mark, id, phase, explanation, citations: spans }
    const original = decisions.get(id)
    if (!original) {
      decisions.set(id, next)
      return
    }
    const sameCitation = !evidence || original.citations.some(ref => ref.start === evidence.start && ref.end === evidence.end && ref.sourceId === evidence.sourceId)
    if (sameCitation && original.status === next.status && original.kind === next.kind && original.value === next.value) return
    const citations = [...original.citations, ...spans.filter(s => !original.citations.some(c => c.sourceId === s.sourceId && c.start === s.start && c.end === s.end))]
    const opposites = (original.kind === 'exclusion') !== (next.kind === 'exclusion')
      && original.status === 'confirmed' && next.status === 'confirmed'
    const exclusiveValues = ['timing', 'budget', 'choice'].includes(next.kind)
      || ['scope', 'platform'].includes(next.topic) || next.topic.startsWith('ownership-') && original.kind !== next.kind
    const mismatch = exclusiveValues && original.status === 'confirmed' && next.status === 'confirmed'
      && original.value.toLowerCase() !== next.value.toLowerCase()
    if (original.kind === 'conflict' || opposites || mismatch) {
      decisions.set(id, {
        ...original, kind: 'conflict', status: 'unclear', value: 'Review conflicting instructions',
        citations, explanation: 'The client gave incompatible instructions for the same decision and phase. Ask which applies.',
      })
    } else if (next.status === 'confirmed' && original.status !== 'confirmed') {
      decisions.set(id, next)
    } else {
      decisions.set(id, { ...original, citations })
    }
  }

  function needs(topic: string, label: string, explanation: string, kind: Kind = 'choice') {
    if (![...decisions.values()].some(d => d.topic === topic && d.phase === 'launch')) {
      record({ topic, label, kind, value: 'To be confirmed', status: 'missing', explanation }, undefined, 'launch')
    }
  }

  for (const clause of clauses(input.text)) {
    const text = clause.text
    const heading = /^(?:for\s+)?(?:launch|mvp|future phase|later|phase\s*(?:1|2|3|one|two|three)|version\s*(?:1|2|3))\s*:?\s*$/iu.test(text)
    if (heading) {
      inherited = phaseOf(text) ?? inherited
      headingEvidence = citation(source, clause)
      continue
    }
    let recognized = false
    const phase = phaseOf(text) ?? inherited
    const uncertain = unsureAboutUse(text)
    const condition = conditionalText(text)
    const titleMatch = website.exec(text)
    const totalPages = pageCount.exec(text)
    const isRequest = knownMeaning(text)
    const inventory = /^(?:we (?:already )?have (?!to\b)|(?:our|their|the) (?:existing|current|previous|old) (?:web)?site (?:has|includes?|offers?|supports?))\b/iu.test(text)
      && !/\b(?:add|build|integrate|want|need|use|keep|retain|reuse|migrate|include it)\b/iu.test(text)
    const mentionsExisting = assertion.test(text) || inventory
    const scopedOwner = ownership(text)
    const date = preciseDatePattern.exec(text)?.[0]
    const vagueTiming = vagueTimingPattern.exec(text)?.[0]
    const timingOnly = vagueTiming && concise(text).toLowerCase() === concise(vagueTiming).toLowerCase()
    const timingContext = launchTiming.test(text) || /\b(?:like|want|need|have)\s+(?:it|this)\b/iu.test(text)
      || !scopedOwner && (titleMatch && isRequest && !mentionsExisting || timingOnly || /^by\s/iu.test(text))

    if (scopedOwner) {
      for (const type of scopedOwner.types) {
        const label = type === 'copy' ? 'Page copy' : type === 'schedule' ? 'Schedule text' : type === 'menu' ? 'Menu content' : type[0].toUpperCase() + type.slice(1)
        record({
          topic: 'ownership-' + type, label, value: concise(text),
          kind: condition ? 'conditional' : scopedOwner.owner,
          status: uncertain || condition || scopedOwner.tentative ? 'unclear' : 'confirmed', condition,
        }, clause, phase)
      }
      recognized = true
    }

    if (timingContext && (date || vagueTiming) && !(scopedOwner && !launchTiming.test(text))) {
      const dates = [...text.matchAll(new RegExp(preciseDatePattern.source, 'giu'))]
      const definiteDate = date && dates.length === 1 && !condition && !uncertain && !noWork.test(text) && !/\b(?:maybe|not|or)\b/iu.test(text)
      record({
        topic: 'launch-date', label: 'Launch date', value: date ?? vagueTiming ?? '',
        kind: condition ? 'conditional' : 'timing', status: definiteDate ? 'confirmed' : 'unclear',
        explanation: date ? undefined : 'A relative urgency word does not specify a delivery date.', condition,
      }, clause, phase)
      recognized = true
    }

    const budget = budgetPattern.exec(text)?.[0]
    if (budget && /\b(?:budget|cost|price|quote|spend|cap|maximum|under|within|up to|we (?:have|can pay))\b/iu.test(text)) {
      record({
        topic: 'budget', label: 'Budget', value: concise(text), kind: 'budget',
        status: uncertain || condition ? 'unclear' : 'confirmed', condition,
      }, clause, phase)
      recognized = true
    } else if (/\b(?:budget|price)\b/iu.test(text) && /\b(?:tbd|open|flexible|decide|undecided|unsure|to be (?:decided|confirmed))\b/iu.test(text)) {
      record({ topic: 'budget', label: 'Budget', value: concise(text), kind: 'budget', status: 'unclear' }, clause, phase)
      recognized = true
    }
    const objective = /\b(?:objective|aim|goal|purpose)\s*(?::|is|will be)|\bto (?:showcase|attract|promote|sell|present|inform|help|generate)\b/iu.exec(text)
    if (objective && !condition && !uncertain && !noWork.test(text)) {
      record({ topic: 'objective', label: 'Project objective', value: concise(text.slice(objective.index)), kind: 'objective', status: 'confirmed' }, clause, phase)
      hasWordedObjective = true
      recognized = true
    }
    if (/\b(?:definition of done|acceptance criteria|consider(?:ed)? (?:done|complete) (?:if|when|once)|done when|complete when|signed off when)\b/iu.test(text)) {
      record({ topic: 'acceptance', label: 'Definition of done', value: concise(text), kind: 'acceptance', status: uncertain ? 'unclear' : 'confirmed' }, clause, phase)
      recognized = true
    }

    if ((titleMatch || totalPages) && isRequest && !mentionsExisting) {
      const match = totalPages ?? titleMatch
      if (match) {
        const part = scopeAt(text, match.index, match.index + match[0].length, inherited)
        const count = totalPages?.[1].toLowerCase()
        const noun = titleMatch?.[0].toLowerCase() ?? 'website'
        const forWhat = /\b(?:website|site|portfolio|store|landing page)\s+for\s+(?:our |a |the |an )?([\p{L}\d][\p{L}\d &’'/-]{1,42}?)(?=[.,!?;:]|\s+(?:with|which|that|and|by|to)\b|$)/iu.exec(text)?.[1]?.trim()
        const product = count ? count + '-page website' : noun
        const article = /^(?:online|eight|8)/iu.test(product) ? 'an ' : 'a '
        const value = part.negated ? 'Exclude ' + product : 'Build ' + article + product + (forWhat ? ' for ' + forWhat : '')
        record({
          topic: 'scope', label: 'Website scope', value,
          kind: part.condition ? 'conditional' : part.negated ? 'exclusion' : 'deliverable',
          status: uncertain || part.condition ? 'unclear' : 'confirmed', condition: part.condition,
        }, clause, part.phase)
        if (!part.negated && !part.condition && !uncertain && part.phase === 'launch') hasSite = true
        recognized = true
      }
    }

    const namedPages = [...text.matchAll(pageLiteral)].map(match => ({ name: match[1], index: match.index, length: match[0].length }))
    const pages = pageList.exec(text)
    if (pages) {
      const offset = text.indexOf(pages[1], pages.index)
      for (const match of pages[1].matchAll(pageListNames)) namedPages.push({ name: match[1], index: offset + match.index, length: match[0].length })
    }
    for (const page of namedPages) {
      if (mentionsExisting || (!isRequest && !pages)) continue
      const name = page.name[0].toUpperCase() + page.name.slice(1).toLowerCase()
      const part = scopeAt(text, page.index, page.index + page.length, inherited)
      record({
        topic: 'page-' + name.toLowerCase().replace(/\s+/gu, '-'), label: name + ' page', value: (part.negated ? 'Exclude the ' : 'Build the ') + name + ' page',
        kind: part.condition ? 'conditional' : part.negated ? 'exclusion' : 'deliverable',
        status: uncertain || part.condition ? 'unclear' : 'confirmed', condition: part.condition,
      }, clause, part.phase)
      recognized = true
    }

    for (const spec of workPatterns) {
      if (spec.topic === 'schedule' && (scopedOwner?.types.includes('schedule') || timingContext && date)) continue
      if (spec.topic === 'menu' && scopedOwner?.types.includes('menu')) continue
      if (spec.topic === 'blog' && namedPages.some(p => /^blog$/iu.test(p.name))) continue
      if (spec.topic === 'faq' && namedPages.some(p => /^faq$/iu.test(p.name))) continue
      for (const hit of text.matchAll(spec.find)) {
        const part = scopeAt(text, hit.index, hit.index + hit[0].length, inherited)
        if (inventory || (!isRequest || mentionsExisting) && !part.negated && !part.condition && !knownMeaning(part.segment)) continue
        if (mentionsExisting && !part.negated && assertion.test(part.segment) && (quotedExample.test(part.segment) || !/\b(?:add|build|integrate|use|need|include|should|want|must)\b/iu.test(part.segment))) continue
        const excluded = part.negated && !uncertain
        const asksQuestion = uncertain || /\b(?:whether|how|which)\s+to\b/iu.test(part.segment) || !excluded && /\b(?:or|versus)\b/iu.test(part.segment) && ['platform', 'reservations', 'payments'].includes(spec.topic)
        const reservationPhrase = concise(hit[0]).toLowerCase()
        const reservationValue = /^(?:reserve|book)\s/u.test(reservationPhrase) ? 'Provide a way to ' + reservationPhrase
          : /^reservations?$/u.test(reservationPhrase) ? 'Support reservations'
          : /\b(?:tables?|appointments?|tickets?|slots?)\b/iu.test(reservationPhrase) ? 'Support ' + reservationPhrase : spec.value
        const value = excluded ? spec.label + ' excluded' : spec.kind === 'constraint' ? concise(text) : spec.topic === 'reservations' ? reservationValue : spec.value
        const status: Status = part.condition || asksQuestion ? 'unclear' : 'confirmed'
        record({
          topic: spec.topic, label: spec.label, value,
          kind: part.condition ? 'conditional' : excluded ? 'exclusion' : spec.kind ?? 'deliverable',
          status, condition: part.condition,
          explanation: part.condition ? 'This item depends on an unresolved condition or is described as optional.' :
            excluded ? 'The client explicitly excluded this work for this phase.' :
            asksQuestion ? 'The wording asks a question or describes options. Confirm which one applies.' : undefined,
        }, clause, part.phase)
        recognized = true

        if (spec.topic === 'reservations' && status === 'confirmed' && !excluded) {
          const specifiedLink = /\b(?:use|link to|add|embed|existing|our)\b[^,.!?]{0,70}\bbooking link\b|\bbooking link\b[^,.!?]{0,110}https?:/iu.test(part.segment)
          const specifiedForm = /\b(?:build|add|create|include|use|provide)\b[^,.!?]{0,55}\b(?:on[- ]site |custom |in[- ]site )?booking form\b/iu.test(part.segment)
          const url = extractUrls(text)[0]
          if (specifiedLink || specifiedForm) {
            record({
              topic: 'reservation-method', label: 'Reservation method', kind: 'choice', status: 'confirmed',
              value: specifiedLink ? (/\b(?:our|existing)\s+(?:existing\s+)?booking link\b/iu.test(part.segment) ? 'Existing booking link' : 'Booking link') : 'Booking form on the site',
            }, clause, part.phase)
            if (specifiedLink && url) record({ topic: 'reservation-url', label: 'Booking URL', kind: 'choice', status: 'confirmed', value: url }, clause, part.phase)
          }
        }
      }
    }

    if (phase === 'launch' && /\b(?:need|want|include|add|deliver|require)\s+(?:the )?(?:content|copy|photos|images)\b/iu.test(text) && !scopedOwner && !noWork.test(text) && !uncertain) {
      record({ topic: 'content', label: 'Website content', value: concise(text), kind: condition ? 'conditional' : 'deliverable', condition, status: condition ? 'unclear' : 'confirmed' }, clause, phase)
      recognized = true
    }
    for (const match of text.matchAll(vagueWords)) {
      if (!isRequest || /^(?:already|currently|our existing)\b/iu.test(text)) continue
      const word = match[0].toLowerCase()
      record({
        topic: 'vague-' + word.replace(/\s+/gu, '-'), label: 'Meaning of “' + word + '”', value: match[0],
        kind: 'choice', status: 'unclear', explanation: 'This description does not define a measurable requirement or a review criterion.',
      }, { text: match[0], start: clause.start + match.index, end: clause.start + match.index + match[0].length }, phase)
      // A design adjective by itself leaves the rest of the clause for review.
    }

    if (!recognized) {
      const textValue = concise(text)
      if (textValue) record({
        topic: 'coverage-' + clause.start, label: 'Review this wording', value: textValue,
        kind: 'coverage', status: 'unclear', explanation: 'The analyser did not classify this wording. Review the source before adding it to scope.',
      }, clause, phase)
    }
  }

  for (const decision of [...decisions.values()]) {
    if (decision.phase !== 'launch' || decision.status !== 'confirmed') continue
    if (decision.topic === 'reservations' && decision.kind === 'deliverable') {
      const first = decision.citations[0]
      if (!decisions.has(decisionId('reservation-method')) && first) record({
        topic: 'reservation-method', label: 'Reservation method', kind: 'choice', status: 'unclear',
        value: 'A way to reserve was requested',
        explanation: 'The client asked for reservations. The implementation method changes the scope of work.',
      }, { text: source.text.slice(first.start, first.end), start: first.start, end: first.end }, 'launch')
      const method = decisions.get(decisionId('reservation-method'))
      if (method?.status === 'confirmed') {
        if (usesBookingLink(method.value)) {
          needs('reservation-url', 'Booking URL', 'The client chose a link and did not supply its address.')
          decision.value = method.value === 'Existing booking link' ? 'Add the client’s existing booking link' : 'Add a booking link'
        } else if (method.value === 'Booking form on the site') decision.value = 'Add a booking form on the site'
      }
    }
    if (decision.topic === 'schedule' && decision.kind === 'deliverable') needs('ownership-schedule', 'Schedule content owner', 'The request says to show the schedule and leaves its content owner open.')
    if (decision.topic === 'menu' && decision.kind === 'deliverable') needs('ownership-menu', 'Menu content owner', 'The source of final menu content affects the handoff.')
  }

  if (decisions.get(decisionId('scope'))?.kind !== 'deliverable') hasSite = false
  const hasProjectSignal = hasSite || category !== 'other' || [...decisions.values()].some(value => value.kind === 'deliverable' || value.kind === 'objective')
  if (!hasSite && category !== 'other') needs('scope', 'Website scope', 'The project needs a clear list of launch deliverables.')
  if (hasProjectSignal || hasWordedObjective) {
    needs('launch-date', 'Launch date', 'An exact date is needed to plan the work.', 'timing')
    const hasRelevantOwner = [...decisions.values()].some(d => d.phase === 'launch' && ['ownership-copy', 'ownership-schedule', 'ownership-menu'].includes(d.topic))
    if (!hasRelevantOwner) needs('ownership-copy', 'Page copy owner', 'The request does not assign responsibility for final page copy.')
    needs('acceptance', 'Definition of done', 'The request leaves how the client will sign off open.', 'acceptance')
  } else {
    needs('scope', 'Launch deliverables', 'State the concrete outcome and deliverables so the project can be scoped.')
  }
  return { input, source, category, decisions: sortedDecisions([...decisions.values()]) }
}
