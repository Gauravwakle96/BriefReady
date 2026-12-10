import { expect, it } from 'vitest'
import { analyse } from '../src/domain/analyse'
import { canEnterLaunch, citationText } from '../src/domain/model'
import { questions } from '../src/domain/questions'
import { pottery } from '../src/domain/sample'
import { startReview, editLine, correctDecision, canUndo, undoReply, visibleDecisions } from '../src/domain/review'
import { applyReply,previewReply } from '../src/domain/replies'
const read=(text:string)=>analyse({text,name:'',category:'auto'})
it('preserves two different conditions and distinct client questions',()=>{
  const a=read('Add payments only if the sponsor approves. Add payments only if the bank approves.')
  const ds=a.decisions.filter(d=>d.topic==='payments')
  expect(ds).toHaveLength(2);expect(ds[0].id).not.toBe(ds[1].id)
  expect(questions(ds)).toHaveLength(2);expect(ds.some(canEnterLaunch)).toBe(false)
})
it('duplicate conditions retain their repeated source offsets',()=>{
  const a=read('Add payments only if approved. Add payments only if approved.')
  expect(a.decisions.filter(d=>d.topic==='payments')).toHaveLength(1)
  expect(a.decisions.find(d=>d.topic==='payments')?.citations).toHaveLength(2)
})
it('does not promote a condition before a comma',()=>expect(read('If the sponsor approves, add payments.').decisions.filter(canEnterLaunch)).toHaveLength(0))
it('cites both sides of a same-sentence contradiction separately',()=>{
  const a=read('Include online payments, but no payments at launch.')
  expect(a.decisions.find(d=>d.topic==='payments')?.citations.map(c=>citationText(c,[a.source]))).toEqual(['Include online payments','no payments at launch.'])
})
it('preserves the negation across a passive list and separates a new positive verb',()=>{
  const a=read('No gallery, newsletter or payments. Skip the blog and add a contact form.')
  expect(a.decisions.filter(canEnterLaunch).map(d=>d.topic)).toEqual(['contact'])
  for(const t of ['gallery','newsletter','payments','blog']) expect(a.decisions.find(d=>d.topic===t)?.kind).toBe('exclusion')
})
it('exposes unknown work after a distinct request verb',()=>{
  const a=read('Build a website and add a basalt counter.')
  expect(a.decisions.filter(d=>d.kind==='coverage').map(d=>d.value)).toContain('add a basalt counter')
})
it('preserves both actors in the same sentence',()=>{
  const a=read('We will supply photos and you will write the copy.')
  expect(a.decisions.find(d=>d.topic==='ownership-copy')?.kind).toBe('developer')
  expect(a.decisions.find(d=>d.topic==='ownership-photos')?.kind).toBe('client')
})
it('an offer to send assets remains open',()=>expect(read('We can supply photos.').decisions.find(d=>d.topic==='ownership-photos')?.status).toBe('unclear'))
it('two alternative dates in one clause need an answer',()=>expect(read('Launch on May 4 or May 9.').decisions.find(d=>d.topic==='launch-date')?.status).toBe('unclear'))
it('never substitutes seats for tables',()=>{
  const a=read('Let visitors reserve a table.')
  expect(a.decisions.find(d=>d.topic==='reservations')?.value).toContain('reserve a table')
  expect(questions(a.decisions)[0].text).not.toMatch(/seat/)
})
it('a booking method already in the request changes its launch task',()=>{
  const a=read('Use our existing booking link.')
  expect(a.decisions.find(d=>d.topic==='reservations')?.value).toContain('existing booking link')
  expect(questions(a.decisions).some(q=>q.decisionId.endsWith('reservation-method'))).toBe(false)
})
it('repeat submission of the same client answer offers no new revision',()=>{
  const s=startReview(analyse(pottery)),key='launch:reservation-method',raw='Use our existing booking link.'
  const n=applyReply(s,previewReply(s,key,raw),undefined)
  expect(previewReply(n,key,raw).patches).toHaveLength(0)
})
it('Undo cannot overwrite a later edit on the affected line',()=>{
  const s=startReview(analyse(pottery)),n=applyReply(s,previewReply(s,'launch:reservation-method','Use our existing booking link.'),undefined)
  const e=n.history.at(-1)!,changed=editLine(n,'launch:reservations','Updated personal wording')
  expect(canUndo(changed,e)).toBe(false);expect(undoReply(changed,e.seq)).toBe(changed)
})
it('moving confirmed reservations to a future phase removes its launch dependency',()=>{
  const s=startReview(analyse(pottery));const n=correctDecision(s,'launch:reservations',{value:'Reserve later',kind:'deliverable',phase:'phase-two',status:'confirmed'})
  expect(visibleDecisions(n).some(d=>d.topic==='reservation-method')).toBe(false)
})
it('keeps a statement about an existing gallery outside the launch checklist',()=>{
  const a=read('Our existing website has a gallery. We have photos. Build a contact form.')
  expect(a.decisions.filter(canEnterLaunch).map(d=>d.topic)).toEqual(['contact'])
})
it('preserves a negative requirement expressed with cannot',()=>{
  expect(read('We cannot take online payments.').decisions.find(d=>d.topic==='payments')?.kind).toBe('exclusion')
})
it('retains the heading that supports a later phase',()=>{
  const a=read('Phase two:\nAdd a gallery.')
  const gallery=a.decisions.find(d=>d.topic==='gallery')!
  expect(gallery.citations.map(c=>citationText(c,[a.source]))).toEqual(['Add a gallery.','Phase two:'])
})
it('never claims a booking link already exists when the client only asks for one',()=>{
  const a=read('Add a booking link.')
  expect(a.decisions.find(d=>d.topic==='reservations')?.value).toBe('Add a booking link')
  const s=startReview(analyse(pottery)),n=applyReply(s,previewReply(s,'launch:reservation-method','Use a booking link.'),undefined)
  expect(n.decisions.find(d=>d.topic==='reservation-method')?.value).toBe('Booking link')
  expect(visibleDecisions(n).some(d=>d.topic==='reservation-url')).toBe(true)
})
it('does not turn an externally hosted form into a custom on-site build',()=>{
  expect(previewReply(startReview(analyse(pottery)),'launch:reservation-method','Use an externally hosted booking form.').patches).toHaveLength(0)
})
