import { describe, expect, it } from 'vitest'
import { analyse } from '../src/domain/analyse'
import { canEnterLaunch, citationText, MAX_REQUEST_LENGTH } from '../src/domain/model'
import { pottery } from '../src/domain/sample'
import { questions } from '../src/domain/questions'
import { clauses } from '../src/domain/text'

const read = (text: string) => analyse({ name: '', category: 'auto', text })
function get(text: string, topic: string, phase = 'launch') {
  return read(text).decisions.find(d => d.topic === topic && d.phase === phase)
}
describe('evidence-backed website requests', () => {
  it.each([
    ['Build a one-page website for our gallery.', 'scope', 'deliverable'],
    ['Include a contact form.', 'contact', 'deliverable'],
    ['Display the restaurant menu.', 'menu', 'deliverable'],
    ['Include a photo gallery.', 'gallery', 'deliverable'],
    ['Take online payments at launch.', 'payments', 'deliverable'],
    ['Please add a searchable directory.', 'search', 'deliverable'],
    ['Add email capture.', 'newsletter', 'deliverable'],
    ['Include a location map.', 'map', 'deliverable'],
    ['Include a shopping cart.', 'cart', 'deliverable'],
    ['Add keyboard navigation.', 'accessibility', 'constraint'],
    ['Build the website using WordPress.', 'platform', 'constraint'],
    ['Our goal is to attract new clients.', 'objective', 'objective'],
    ['Our budget is ₹35,000.', 'budget', 'budget'],
    ['The cost cap is USD 4000.', 'budget', 'budget'],
    ['Launch by 2027-02-14.', 'launch-date', 'timing'],
    ['Deadline is 14 February 2027.', 'launch-date', 'timing'],
    ['We will supply the photos.', 'ownership-photos', 'client'],
    ['You will write the final copy.', 'ownership-copy', 'developer'],
    ['We will provide the final schedule text.', 'ownership-schedule', 'client'],
    ['Done when the owner approves the layout.', 'acceptance', 'acceptance'],
  ])('%s', (text, topic, kind) => {
    const d = get(text, topic)
    expect(d).toMatchObject({ status: 'confirmed', kind })
    expect(citationText(d!.citations[0], [read(text).source])).toBe(text)
  })

  it.each([
    ['No online payments at launch.', 'payments', 'exclusion', 'confirmed', 'launch'],
    ['We do not need a contact form at launch.', 'contact', 'exclusion', 'confirmed', 'launch'],
    ['Skip the gallery.', 'gallery', 'exclusion', 'confirmed', 'launch'],
    ['Add payments in phase two.', 'payments', 'deliverable', 'confirmed', 'phase-two'],
    ['Build user accounts in phase three.', 'accounts', 'deliverable', 'confirmed', 'phase-three'],
    ['Add the menu after launch.', 'menu', 'deliverable', 'confirmed', 'later'],
    ['Add payments only if the sponsor approves.', 'payments', 'conditional', 'unclear', 'launch'],
    ['Maybe add a gallery.', 'gallery', 'conditional', 'unclear', 'launch'],
    ['Can we include a contact form?', 'contact', 'deliverable', 'unclear', 'launch'],
    ['Build a modern portfolio.', 'vague-modern', 'choice', 'unclear', 'launch'],
    ['We would like it soon.', 'launch-date', 'timing', 'unclear', 'launch'],
    ['We want the website ASAP.', 'launch-date', 'timing', 'unclear', 'launch'],
  ])('scope boundary: %s', (text,topic,kind,status,phase)=>{
    const d=get(text,topic,phase)
    expect(d).toMatchObject({kind,status})
    expect(canEnterLaunch(d!)).toBe(false)
  })
  it('keeps both sides of a launch conflict',()=>{
    const text='Take online payments at launch. No online payments at launch.'
    const d=get(text,'payments')!
    expect(d).toMatchObject({status:'unclear',kind:'conflict'})
    expect(d.citations.map(c=>citationText(c,[read(text).source]))).toEqual(['Take online payments at launch.','No online payments at launch.'])
  })
  it('keeps an excluded launch item separate from a confirmed second phase',()=>{
    const text='No contact form at launch. Add a contact form in phase two.'
    expect(get(text,'contact')?.kind).toBe('exclusion')
    expect(get(text,'contact','phase-two')?.kind).toBe('deliverable')
  })
  it('extracts the list of named launch pages',()=>{
    const ds=read('Build a website. Pages: Home, About, Services and Contact.').decisions
    for(const t of ['page-home','page-about','page-services','page-contact']) expect(ds.find(d=>d.topic===t)).toMatchObject({status:'confirmed',kind:'deliverable'})
  })
  it('merges a repeated requirement with both UTF-16 occurrences',()=>{
    const text='🪴 Studio. Add a gallery. Add a gallery.'
    const all=read(text), gallery=all.decisions.find(d=>d.topic==='gallery')!
    expect(gallery.citations.map(c=>c.start)).toEqual([text.indexOf('Add a gallery'),text.lastIndexOf('Add a gallery')])
  })
  it('short vague-word spans exclude surrounding text',()=>{
    const text='Build a simple website.'
    const a=read(text), d=a.decisions.find(d=>d.topic==='vague-simple')!
    expect(citationText(d.citations[0],[a.source])).toBe('simple')
  })
  it('rejects blank input',()=>expect(()=>read(' \r\n\t ')).toThrow(/paste/i))
  it('rejects over-limit text',()=>expect(()=>read('a'.repeat(MAX_REQUEST_LENGTH+1))).toThrow(/20,000/))
  it('accepts exactly the maximum length',()=>expect(read('a'.repeat(MAX_REQUEST_LENGTH)).source.text.length).toBe(MAX_REQUEST_LENGTH))
  it('preserves line breaks and punctuation in the original',()=>{
    const text='  Build a site.\r\n• Add a gallery!\n- Add a blog.  '
    expect(read(text).source.text).toBe(text)
    for(const c of clauses(text)) expect(text.slice(c.start,c.end)).toBe(c.text)
  })
  it('gives unknown wording to the reviewer and creates no launch task',()=>{
    const a=read('Please calibrate the starlight relay.')
    expect(a.decisions.some(d=>d.kind==='coverage'&&d.status==='unclear')).toBe(true)
    expect(a.decisions.filter(canEnterLaunch)).toHaveLength(0)
  })
  it('rejects an existing app mentioned for inspiration as a deliverable',()=>{
    expect(read('For inspiration, their existing site has a shopping cart.').decisions.filter(canEnterLaunch)).toHaveLength(0)
  })
  it('flags an explicitly contradictory date',()=>{
    expect(get('Launch by 12 May 2027. Launch by 18 May 2027.','launch-date')?.kind).toBe('conflict')
  })
  it('recognises phase headings across bullet lists',()=>{
    expect(get('Phase two:\n- Add a gallery.\nLaunch:\n- Add a blog.','gallery','phase-two')?.status).toBe('confirmed')
  })
  it('never fabricates a quote for a missing owner',()=>{
    const d=get('Build a website.','ownership-copy')
    expect(d).toMatchObject({status:'missing',citations:[]})
  })
  it('extracts the exact pottery launch baseline',()=>{
    expect(analyse(pottery).decisions.filter(canEnterLaunch).map(d=>d.topic).sort()).toEqual(['reservations','schedule','scope'])
  })
  it('orders distinct questions by blocked decisions and suppresses excluded payment follow-up',()=>{
    const a=read(pottery.text+' Make it modern.')
    const qs=questions(a.decisions)
    expect(qs.map(q=>q.decisionId)).toEqual(['launch:reservation-method','launch:launch-date','launch:ownership-schedule'])
    expect(qs[0].reason).toMatch(/estimate/)
  })
  it('never demands a schedule author when a client has explicitly taken ownership',()=>{
    const a=read('Display the schedule. We will supply the schedule.')
    expect(questions(a.decisions).some(q=>q.decisionId.endsWith('ownership-schedule'))).toBe(false)
  })
  it('treats incompatible clauses in a single sentence as opposing instructions',()=>{
    const d=get('Include online payments, but no online payments at launch.','payments')
    expect(d?.kind).toBe('conflict')
  })
  it('does not promote a payment feature of a reference website',()=>{
    expect(read('We want a website like their existing site, which already has online payments.').decisions.filter(canEnterLaunch).map(d=>d.topic)).not.toContain('payments')
  })
  it('does not convert a hypothetical owner into a promise',()=>{
    const a=read('We might send photos if funding is approved.')
    expect(a.decisions.some(d=>d.topic==='ownership-photos'&&d.status==='confirmed')).toBe(false)
  })
})
