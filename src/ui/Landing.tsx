import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { ArrowDown, ArrowRight, ArrowUpRight, BookOpenCheck, Check, ClipboardList, FileText, Fingerprint, Layers, ListChecks, LockKeyhole, MessageSquareText, Pause, Play, Quote, RotateCcw, ScanLine, SquarePen } from 'lucide-react'
import { analyse } from '../domain/analyse'
import { pottery } from '../domain/sample'
import { startReview } from '../domain/review'
import { checklist } from '../domain/output'
import type { Decision } from '../domain/model'
import { Badge, Highlight } from './common'

const sample = startReview(analyse(pottery))
const sampleWork = checklist(sample)
const focusDecisions = ['schedule', 'launch-date', 'payments'].map(topic => sample.decisions.find(d => d.topic === topic)!)
const steps = [
  { title: 'Read the request', detail: 'Paste the message exactly as it arrived. Keep every original phrase within reach.', icon: MessageSquareText },
  { title: 'Review the evidence', detail: 'Inspect what is confirmed, ambiguous or missing. Follow each finding back to the client’s words.', icon: ScanLine },
  { title: 'Shape the brief', detail: 'Review the launch checklist, resolve open questions and copy the brief you agreed on.', icon: BookOpenCheck },
]
function Demo({ step, setStep, playing, toggle }: { step: number; setStep: (value: number) => void; playing: boolean; toggle: () => void }) {
  const [selected, setSelected] = useState<Decision>(focusDecisions[0])
  const abbreviated = step === 2 ? 'Reviewed brief' : step === 1 ? 'Evidence review' : 'Original request'
  return <div className="demo-board" aria-label="Interactive pottery example">
    <div className="board-top"><span><i/> Live product preview</span><span>BR / 01</span></div>
    <div className="paper-stack"><div className="demo-paper">
      <div className="paper-heading"><span className="paper-icon"><FileText size={19}/></span><div><small>Sample project</small><strong>Pottery workshop</strong></div><span className="page-index">01 / 01</span></div>
      <div className="demo-tabs" aria-label="Example stages">{['Request', 'Findings', 'Brief'].map((s, i) => <button key={s} aria-pressed={step === i} className={step === i ? 'selected' : ''} onClick={() => setStep(i)}>{s}</button>)}</div>
      <div className="demo-body" key={step}><div className="eyebrow"><span className="line"/> {abbreviated}</div>
      {step === 0 ? <><p className="paper-request"><Highlight source={sample.analysis.source} citation={selected.citations[0]}/></p><div className="demo-foot"><Quote size={13}/> Original client message</div></> :
      step === 1 ? <><p className="demo-quote">“{sample.analysis.source.text.slice(selected.citations[0].start, selected.citations[0].end)}”</p>
        <div className="demo-findings">{focusDecisions.map(d => <button key={d.id} aria-pressed={selected.id === d.id} onClick={() => setSelected(d)}><span className="mini-dot"/><span>{d.label}</span><Badge status={d.status}/></button>)}</div></> :
      <><h3 className="demo-brief-title">Launch deliverables</h3><ul className="sample-checks">{sampleWork.map(d => <li key={d.id}><ListChecks size={14}/>{d.value}</li>)}</ul><div className="demo-foot"><SquarePen size={13}/> Editable in the workspace</div></>}</div>
    </div></div>
    <div className="board-controls"><div className="step-meter" role="img" aria-label={'Step ' + (step + 1) + ' of 3'}>{steps.map((s, i) => <i key={s.title} className={i === step ? 'active' : ''}/>)}</div>
      <button onClick={toggle} aria-label={playing ? 'Pause walkthrough' : 'Play walkthrough'}>{playing ? <Pause size={13}/> : <Play size={13}/>} {playing ? 'Pause' : 'Play walkthrough'}</button></div>
  </div>
}
export function Landing({ openExample }: { openExample: () => void }) {
  const [step, setStep] = useState(1)
  const [playing, setPlaying] = useState(false)
  const how = useRef<HTMLElement>(null)
  const intro = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!playing) return
    const timer = setTimeout(() => { if (step === 2) setPlaying(false); else setStep(step + 1) }, 2400)
    return () => clearTimeout(timer)
  }, [playing, step])
  useEffect(() => {
    if (!how.current || !window.IntersectionObserver) return
    const observer = new IntersectionObserver(entries => { for (const entry of entries) if (entry.isIntersecting) { entry.target.classList.add('in-view'); observer.unobserve(entry.target) } })
    how.current.querySelectorAll('.reveal').forEach(el => observer.observe(el))
    return () => observer.disconnect()
  }, [])
  function pick(value: number) { setPlaying(false); setStep(value) }
  return <main id="main" className="landing">
    <section className="hero shell"><div className="hero-copy"><div className="eyebrow accent"><span className="line"/> Project scoping workspace</div>
      <h1 aria-label="Turn Unclear Client Requests Into Crystal-Clear Project Briefs.">{['Turn', 'Unclear', 'Client', 'Requests', 'Into', 'Crystal-Clear', 'Project', 'Briefs.'].map((word, i) =>
        <span className={i === 5 ? 'word accent-word' : 'word'} style={{ '--i': i } as CSSProperties} key={word}>{word}{' '}</span>)}</h1>
      <p className="lead">Trace requirements to the client’s own words, surface the decisions that affect your quote, and leave with an editable brief.</p>
      <div className="actions hero-actions"><a className="button primary" href="#new">Create a brief <ArrowRight size={16}/></a><button className="button secondary" onClick={openExample}><Play size={14}/> Try the example</button></div>
      <div className="privacy-line"><LockKeyhole size={14}/> Private in your browser <span>·</span> No account required</div></div>
      <div ref={intro}><Demo step={step} setStep={pick} playing={playing} toggle={() => { if (playing) setPlaying(false); else { setStep(0); setPlaying(true) } }}/></div></section>
    <div className="cap-band"><div className="shell cap-content"><span><Fingerprint/> Source-linked evidence</span><span><Layers/> Scope boundaries</span><span><RotateCcw/> Reversible decisions</span></div></div>
    <section ref={how} className="shell how"><div className="how-intro"><div className="eyebrow accent"><span className="line"/> How it works</div><h2>From a message<br/> to a <em>shared plan.</em></h2>
      <p>Keep a clear record of what the client asked for and what still needs their answer.</p><a className="text-action" href="#new">Open the workspace <ArrowUpRight size={15}/></a></div>
      <div className="how-steps">{steps.map((s, i) => <div className="how-row reveal" key={s.title}><span className="how-icon"><s.icon size={20}/></span><div><h3>{s.title}</h3><p>{s.detail}</p>
        <button className="text-action" onClick={() => { pick(i); intro.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'center' }) }}>View example <ArrowUpRight size={13}/></button></div></div>)}</div></section>
    <section className="shell landing-end"><ClipboardList size={23}/><h2>Have a client message?</h2><a className="button primary" href="#new">Start a brief <ArrowRight size={15}/></a></section>
    <footer className="shell footer"><span><Check size={14}/> BriefReady</span><a href="#privacy">Privacy & settings <ArrowDown size={12}/></a></footer>
  </main>
}
